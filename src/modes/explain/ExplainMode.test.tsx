// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createAgent } from '@ui-sdk/react/agent';
import { getDefaultStore } from 'jotai';
import { afterEach, expect, test, vi } from 'vite-plus/test';
import { modeAtom } from '../../state/modeState';
import { syncConfigWithUrl } from '../../state/urlSync';
import { allow, pageAgent } from '../../ui/agent/policy';
import ExplainMode from './ExplainMode';
import ExamplesPage from './examples/ExamplesPage';
import { exampleById, EXAMPLES } from './examples/examples';
import { exampleHash } from './examples/links';

vi.mock(
  '@ui5/webcomponents-fiori/dist/illustrations/UnableToLoad.js',
  () => ({}),
);
vi.mock('@ui5/webcomponents-react', () => ({
  Card: 'ui5-card',
  DynamicPage: 'ui5-dynamic-page',
  Icon: 'ui5-icon',
  IllustratedMessage: 'ui5-illustrated-message',
  MessageStrip: 'ui5-message-strip',
  ObjectStatus: 'ui5-object-status',
  Table: 'ui5-table',
  TableCell: 'ui5-table-cell',
  TableGroupRow: 'ui5-table-group-row',
  TableHeaderCell: 'ui5-table-header-cell',
  TableHeaderRow: 'ui5-table-header-row',
  TableRow: 'ui5-table-row',
  Title: 'ui5-title',
}));

const agent = pageAgent(createAgent({ allow }));
const store = getDefaultStore();

afterEach(() => {
  cleanup();
  sessionStorage.clear();
  window.history.replaceState(null, '', '/');
  store.set(modeAtom, 'simple');
});

function openExplanation(id: string) {
  const hash = exampleHash(exampleById(id)!);
  window.history.replaceState(null, '', hash);
  const stop = syncConfigWithUrl(store);
  stop();
  render(<ExplainMode />);
  return hash;
}

test.each([
  ['estimate-scaling', /Estimated Cost.*EUR.*per month.*CU.*Minimum.*Maximum/],
  ['bill-matches', /Amount Billed.*EUR.*2026.*CU.*invoice remains/],
  [
    'bill-differs',
    /Cost at Calculator Prices.*EUR.*2026.*CU.*less than charged.*Charged.*invoice remains/,
  ],
  [
    'pair-near-maximum',
    /Amount Billed.*EUR.*2026.*CU.*Minimum.*Maximum.*invoice remains/,
  ],
] as const)(
  'Explain keeps %s read-only and omits private labels',
  (id, expected) => {
    const hash = openExplanation(id);
    const output = agent.snapshot();
    expect(output).toMatchObject([
      {
        component: 'estimate',
        actions: [],
        value: expect.stringMatching(expected),
      },
    ]);
    expect(JSON.stringify(output)).not.toMatch(
      /prod-eu10|finance-prod|Base Pool|#mode|usage=/,
    );
    expect(window.location.hash).toBe(hash);
  },
);

test('a refused link publishes no substitute estimate', () => {
  const hash = openExplanation('refused-cut-short');
  expect(agent.snapshot()).toEqual([]);
  expect(screen.getByText('Open the Calculator')).toBeDefined();
  expect(window.location.hash).toBe(hash);
});

test('Examples keeps the draft private when an agent opens a scenario and the user returns', async () => {
  const user = userEvent.setup();
  store.set(modeAtom, 'explain-examples');
  const examplesHash = '#mode=explain-examples';
  window.history.replaceState(null, '', examplesHash);
  const app = render(<ExamplesPage />);
  await user.click(screen.getByLabelText('Choose billing period start'));
  expect(await screen.findByRole('grid')).toBeDefined();
  await user.keyboard('{Escape}');
  const period = screen.getByLabelText('Billing period start');
  await user.clear(period);
  await user.type(period, '2026-11-02{Enter}');
  const usage = () =>
    screen.getByLabelText<HTMLTextAreaElement>('Usage Statement').value;
  expect(JSON.parse(usage()).period).toEqual({
    start: '2026-11-02',
    end: '2026-10-31',
  });
  expect(screen.getByText(/Explain refuses this statement/)).toBeDefined();

  const draft = usage();
  const scenarios = agent.snapshot();
  expect(scenarios.map(({ label }) => label)).toEqual(
    EXAMPLES.map(({ title }) => `Open example ${title}`),
  );
  const result = await agent.act({
    steps: [{ ref: scenarios[0].ref, action: 'press' }],
  });
  expect(result.ok).toBe(true);
  expect(window.location.hash).toBe(exampleHash(EXAMPLES[0]));
  app.unmount();
  window.history.back();
  await waitFor(() => expect(window.location.hash).toBe(examplesHash));
  render(<ExamplesPage />);
  expect(usage()).toBe(draft);
});

test('builder rate changes reach both payloads while Reset restores the scenario link', async () => {
  const user = userEvent.setup();
  store.set(modeAtom, 'explain-examples');
  render(<ExamplesPage />);
  const example = exampleById('pair-near-maximum')!;
  await user.click(screen.getByLabelText(`Edit ${example.title}`));
  const rate = screen.getByLabelText('Conversion Rate');
  await user.clear(rate);
  await user.type(rate, '0,87{Enter}');
  const payload = (label: string) =>
    JSON.parse(screen.getByLabelText<HTMLTextAreaElement>(label).value);
  expect(payload('Usage Statement').rate).toBe(0.87);
  expect(payload('Configuration').conversionRate).toBe(0.87);
  await user.click(screen.getByLabelText('Reset Link Builder'));
  expect(screen.getByLabelText<HTMLInputElement>('Link').value).toContain(
    exampleHash(example),
  );
});
