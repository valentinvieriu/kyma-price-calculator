// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createAgent } from '@ui-sdk/react/agent';
import type { DatePickerDomRef } from '@ui5/webcomponents-react/DatePicker';
import type { InputDomRef } from '@ui5/webcomponents-react/Input';
import type { TextAreaDomRef } from '@ui5/webcomponents-react/TextArea';
import { getDefaultStore } from 'jotai';
import { afterEach, expect, test, vi } from 'vite-plus/test';
import { modeAtom } from '../../state/modeState';
import { syncConfigWithUrl } from '../../state/urlSync';
import { allow, pageAgent } from '../../ui/agent/policy';
import ExplainMode from './ExplainMode';
import ExamplesPage from './examples/ExamplesPage';
import { MIGRATION_SAMPLES } from '../simple/migrationSamples';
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
const payload = (name: 'usage' | 'config') =>
  document.querySelector<TextAreaDomRef>(
    `ui5-textarea[accessible-name-ref="examples-${name}-title"]`,
  )!.value;

function commit(input: HTMLElement, value: string) {
  input.focus();
  fireEvent.input(input, { target: { value }, composed: true });
  fireEvent.change(input);
  input.blur();
}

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

test('a shared estimate shows its pricing without an edit shortcut', () => {
  openExplanation('estimate-scaling');
  expect(screen.getByText('720 h · 0,85 EUR/CU')).toBeTruthy();
  expect(screen.queryByLabelText('Edit Pricing')).toBeNull();
});

test('a refused link publishes no substitute estimate', () => {
  const hash = openExplanation('refused-cut-short');
  expect(agent.snapshot()).toEqual([]);
  expect(screen.getByText('Open the Calculator')).toBeDefined();
  expect(window.location.hash).toBe(hash);
});

test('Examples keeps the draft private when an agent opens a scenario and the user returns', async () => {
  store.set(modeAtom, 'explain-examples');
  const examplesHash = '#mode=explain-examples';
  window.history.replaceState(null, '', examplesHash);
  const app = render(<ExamplesPage />);
  const period = document.querySelector<DatePickerDomRef>('#examples-start')!;
  const control = (await period.getFocusDomRefAsync()) as InputDomRef;
  const input = (await control.getFocusDomRefAsync())!;
  expect(period.accessibleName).toBe('Billing period start');
  input.focus();
  fireEvent.keyDown(input, { key: 'F4', composed: true });
  await waitFor(() => expect(period.open).toBe(true));
  fireEvent.keyDown(input, { key: 'Escape', composed: true });
  await waitFor(() => expect(period.open).toBe(false));
  commit(input, '2026-11-02');
  await waitFor(() =>
    expect(JSON.parse(payload('usage')).period).toEqual({
      start: '2026-11-02',
      end: '2026-10-31',
    }),
  );
  expect(screen.getByText(/Explain refuses this statement/)).toBeDefined();

  const draft = payload('usage');
  const scenarios = agent.snapshot();
  expect(scenarios.map(({ label }) => label)).toEqual(
    [...MIGRATION_SAMPLES, ...EXAMPLES].map(
      ({ title }) => `Open example ${title}`,
    ),
  );
  const result = await agent.act({
    steps: [
      {
        ref: scenarios.find(
          (entry) => entry.label === `Open example ${EXAMPLES[0].title}`,
        )!.ref,
        action: 'press',
      },
    ],
  });
  expect(result.ok).toBe(true);
  expect(window.location.hash).toBe(exampleHash(EXAMPLES[0]));
  app.unmount();
  window.history.back();
  await waitFor(() => expect(window.location.hash).toBe(examplesHash));
  render(<ExamplesPage />);
  expect(payload('usage')).toBe(draft);
});

test('a renamed example keeps the edited draft in this tab', () => {
  store.set(modeAtom, 'explain-examples');
  const draft = { sourceId: 'old-example', usage: '{"rate":0.74}', config: '' };
  sessionStorage.setItem('kpc-explain-examples', JSON.stringify(draft));
  render(<ExamplesPage />);
  expect(payload('usage')).toBe(draft.usage);
  expect(screen.getByText('Saved draft')).toBeTruthy();
  expect(screen.getByLabelText('Reset Link Builder')).toMatchObject({
    disabled: true,
  });
});

test('builder rate changes reach both payloads while Reset restores the scenario link', async () => {
  const user = userEvent.setup();
  store.set(modeAtom, 'explain-examples');
  render(<ExamplesPage />);
  const example = exampleById('pair-near-maximum')!;
  await user.click(screen.getByLabelText(`Edit ${example.title}`));
  const rate = document.querySelector<InputDomRef>('#examples-rate')!;
  const input = (await rate.getFocusDomRefAsync())!;
  commit(input, '0,87');
  await waitFor(() => expect(JSON.parse(payload('usage')).rate).toBe(0.87));
  expect(JSON.parse(payload('config')).conversionRate).toBe(0.87);
  await user.click(screen.getByLabelText('Reset Link Builder'));
  expect(
    document.querySelector<InputDomRef>('.examples-link')!.value,
  ).toContain(exampleHash(example));
});
