// @vitest-environment jsdom
import type { ReactNode } from 'react';
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createAgent } from '@ui-sdk/react/agent';
import type { InputDomRef } from '@ui5/webcomponents-react/Input';
import type { ListItemStandardDomRef } from '@ui5/webcomponents-react/ListItemStandard';
import type { TextAreaDomRef } from '@ui5/webcomponents-react/TextArea';
import { createStore, Provider } from 'jotai';
import { afterEach, expect, test, vi } from 'vite-plus/test';
import { storageItemsState } from '../../state/storage/storageItems';
import { storageOf } from '../../test/estimateFixtures';
import { totalCostsAtom } from '../../state/costState';
import { configSnapshotAtom } from '../../state/configSnapshot';
import { modeAtom } from '../../state/modeState';
import { formatCU, formatCurrency } from '../../utils/format';
import { allow, pageAgent } from '../../ui/agent/policy';
import {
  GUIDED_LIMITS,
  guidedAnswersAtom,
  startingAnswers,
} from './guidedState';
import { SettingsProvider } from '../../components/Settings/SettingsDialog';
import SimpleMode from './SimpleMode';

// Keep the interactive controls in jsdom without the UI5 page layout.
vi.mock('@ui5/webcomponents-react', () => ({
  ...Object.fromEntries(
    [
      'Title',
      'Text',
      'Table',
      'TableRow',
      'TableCell',
      'TableHeaderCell',
      'TableHeaderRow',
      'Icon',
      'MessageStrip',
      'ObjectStatus',
    ].map((name) => [name, 'ui5-' + name.toLowerCase()]),
  ),
  DynamicPage: ({ children }: { children: ReactNode }) => children,
}));

const agent = pageAgent(createAgent({ allow }));
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const control = (label: string) =>
  agent.snapshot().find((item) => item.label === label)!;
async function change(label: string, value?: string | number) {
  const { ref } = control(label);
  const step =
    value === undefined
      ? { ref, action: 'press', args: [] }
      : { ref, action: 'setValue', args: [value] };
  expect(await agent.act({ steps: [step] })).toMatchObject({ ok: true });
}

test('the example and the edited layout show spare memory for the base nodes', async () => {
  const store = createStore();
  render(
    <Provider store={store}>
      <SettingsProvider>
        <SimpleMode />
      </SettingsProvider>
    </Provider>,
  );
  expect(screen.getByText('3 nodes × 8 GiB')).toBeTruthy();
  expect(screen.getByText('2,48 GiB spare in total')).toBeTruthy();
  expect(screen.getByText(/6 instances request 12 GiB/)).toBeTruthy();
  await change('Starting point', 'cloud-foundry');
  await change('Instances of application 1', 3);
  expect(screen.getByText('3 nodes × 16 GiB')).toBeTruthy();
  expect(screen.getByText('25,48 GiB spare in total')).toBeTruthy();
  expect(screen.getByText(/Each instance must fit on one node/)).toBeTruthy();
  await change('Load', '12');
  await change(
    'How Much Capacity Does a Peak Need, Compared with Normal?',
    '3',
  );
  expect(screen.getByText('25,48 GiB spare at normal load')).toBeTruthy();
  act(() => store.set(storageItemsState, storageOf({ nfs: [32] })));
  expect(screen.getByText('Estimate from Advanced')).toBeTruthy();
  expect(screen.queryByText(/GiB spare/)).toBeNull();
});

test('a workload that exceeds cluster capacity has no spare memory claim', () => {
  const store = createStore();
  store.set(guidedAnswersAtom, {
    ...startingAnswers('new'),
    sizing: 'total',
    memoryGib: GUIDED_LIMITS.memoryGib.max,
  });
  render(
    <Provider store={store}>
      <SettingsProvider>
        <SimpleMode />
      </SettingsProvider>
    </Provider>,
  );
  expect(screen.getByText(/more than one cluster holds/)).toBeTruthy();
  expect(screen.queryByText(/GiB spare/)).toBeNull();
});

test('Guided edits update one live estimate and transfer it directly to Advanced', async () => {
  const store = createStore();
  const user = userEvent.setup();
  render(
    <Provider store={store}>
      <SettingsProvider>
        <SimpleMode />
      </SettingsProvider>
    </Provider>,
  );
  expect(control('Starting point').items).toContainEqual({
    value: 'cloud-foundry',
    label: 'I run applications on Cloud Foundry',
  });
  await change('Starting point', 'cloud-foundry');
  expect(control('Starting point')).toBeUndefined();
  expect(screen.queryByText('Next Step')).toBeNull();
  expect(screen.queryByText('Review')).toBeNull();
  expect(screen.queryByLabelText('Start Over')).toBeNull();
  expect(control('Fine-Tune in Advanced')).toBeDefined();
  expect(control('Current estimate').value).toContain('Example Cost');
  const app = document.querySelector<InputDomRef>('#guided-app-0-name')!;
  expect(app.accessibleName).toBe('Name of application 1');
  fireEvent.input((await app.getFocusDomRefAsync())!, {
    target: { value: 'private' },
  });
  expect(JSON.stringify(agent.snapshot())).not.toMatch(
    /private|Paste from Cloud Foundry|Remove|Start Over/,
  );
  await change('Instances of application 1', 6);
  await change('Memory of one instance of application 1', '2048');
  expect(store.get(guidedAnswersAtom)?.apps[0]).toMatchObject({
    name: 'private',
    instances: 6,
    memoryMb: 2048,
  });
  await change('Load', '30');
  await change('Data Your Applications Keep on Disk', '250');
  await change('Kyma Modules', 'minimal');
  expect(control('Current estimate').value).toContain('Estimated Cost');
  expect(store.get(guidedAnswersAtom)).toMatchObject({
    peakFactor: 2,
    loadPercent: 30,
    dataGib: 250,
    modules: 'minimal',
  });
  const provision = control('Provision This Cluster');
  expect(provision.open).toBe(false);
  expect(document.querySelector('.provisioning-json')).toBeNull();
  expect(
    await agent.act({
      steps: [{ ref: provision.ref, action: 'setOpen', args: [true] }],
    }),
  ).toMatchObject({ ok: true });
  expect(document.querySelector('.provisioning-json')).toBeNull();
  await change('Provider Settings');
  await change('Cloud Provider', 'aws');
  expect(document.querySelector('.provisioning-json')).toBeNull();
  await change('Cluster Region', 'eu-central-1');
  const preview = document.querySelector<TextAreaDomRef>('.provisioning-json')!;
  const [base] = store.get(configSnapshotAtom).pools;
  expect(JSON.parse(preview.value)).toEqual({
    name: 'kyma-cluster',
    region: 'eu-central-1',
    machineType: 'mi.xlarge',
    autoScalerMin: base.nodes,
    autoScalerMax: base.maxNodes,
    modules: { list: [{ name: 'btp-operator' }] },
    oidc: {
      list: [
        expect.objectContaining({
          issuerURL: 'https://kyma.accounts.ondemand.com',
        }),
      ],
    },
  });
  await user.click(screen.getByText('Copy JSON'));
  expect(await navigator.clipboard.readText()).toBe(preview.value);
  await change('Edit Pricing');
  await change('Running Hours', 168);
  await change('Price per CU', 0.8);
  const total = store.get(totalCostsAtom);
  expect(control('Current estimate').value).toContain(formatCurrency(total.CC));
  expect(control('Current estimate').value).toContain(formatCU(total.CU));
  await user.click(screen.getByText('Close'));
  expect(screen.getByText('168 h · 0,80 EUR/CU')).toBeTruthy();
  expect(control('Use my answers again')).toBeUndefined();
  act(() => store.set(storageItemsState, storageOf({ nfs: [32] })));
  const advanced = control('Current estimate').value;
  expect(advanced).toContain('week');
  expect(control('Provision This Cluster')).toBeUndefined();
  expect(preview.isConnected).toBe(false);
  await change('Use my answers again');
  expect(store.get(totalCostsAtom)).toEqual(total);
  expect(control('Instances of application 1').value).toBe(6);
  expect(control('Provision This Cluster')).toBeDefined();
  const snapshot = store.get(configSnapshotAtom);
  await change('Fine-Tune in Advanced');
  expect(store.get(modeAtom)).toBe('advanced');
  expect(store.get(configSnapshotAtom)).toEqual(snapshot);
});

test('the handoff uses the current configuration even if the answers differ', async () => {
  const store = createStore();
  store.set(modeAtom, 'simple');
  store.set(guidedAnswersAtom, startingAnswers('new'));
  store.set(storageItemsState, storageOf({ nfs: [64] }));
  const snapshot = store.get(configSnapshotAtom);
  render(
    <Provider store={store}>
      <SettingsProvider>
        <SimpleMode />
      </SettingsProvider>
    </Provider>,
  );
  expect(control('Use my answers again')).toBeDefined();
  await change('Fine-Tune in Advanced');
  expect(store.get(modeAtom)).toBe('advanced');
  expect(store.get(configSnapshotAtom)).toEqual(snapshot);
});

test('A phone offers the entire form and one live estimate', async () => {
  const media = window.matchMedia;
  vi.spyOn(window, 'matchMedia').mockImplementation((query) =>
    Object.assign(media(query), { matches: query.includes('max-width') }),
  );
  const store = createStore();
  const user = userEvent.setup();
  render(
    <Provider store={store}>
      <SettingsProvider>
        <SimpleMode />
      </SettingsProvider>
    </Provider>,
  );
  const group = screen.getByLabelText('Starting point');
  const row = group.querySelector<ListItemStandardDomRef>(
    'ui5-li[data-value="new"]',
  )!;
  await row.focus();
  expect(row.text).toBe('I am planning something new');
  expect(row.type).toBe('Navigation');
  fireEvent.keyDown(row.getFocusDomRef()!, { key: 'Enter' });
  expect(store.get(guidedAnswersAtom)?.origin).toBe('new');
  expect(control('Starting point')).toBeUndefined();
  expect(control('Load').value).toBe('steady');
  expect(control('Data Your Applications Keep on Disk')).toBeDefined();
  expect(control('Fine-Tune in Advanced')).toBeDefined();
  await change('How to size the applications', 'total');
  await change('Memory of All Running Instances Together', 48);
  const estimates = () =>
    agent.snapshot().filter((item) => item.component === 'estimate');
  expect(estimates()).toHaveLength(1);
  const { value } = estimates()[0];
  expect(value).toContain(formatCurrency(store.get(totalCostsAtom).CC));
  await change('Your Estimate');
  expect(
    screen.getByText(/48 GiB .*split evenly across the nodes/),
  ).toBeTruthy();
  expect(estimates().map((item) => item.value)).toEqual([value]);
  expect(control('Fine-Tune in Advanced')).toBeUndefined();
  await user.keyboard('{Escape}');
  await waitFor(() => expect(control('Fine-Tune in Advanced')).toBeDefined());
  expect(control('Memory of All Running Instances Together').value).toBe(48);
});

test('Cloud Foundry paste stays manual until the reviewed apps are accepted', async () => {
  const store = createStore();
  const user = userEvent.setup();
  render(
    <Provider store={store}>
      <SettingsProvider>
        <SimpleMode />
      </SettingsProvider>
    </Provider>,
  );
  await change('Starting point', 'cloud-foundry');
  await user.click(screen.getByLabelText('Paste from Cloud Foundry'));
  const input = document.querySelector<TextAreaDomRef>('#guided-import-text')!;
  expect(input.accessibleName).toBe(
    'Your manifest.yml, or the output of cf apps',
  );
  fireEvent.input((await input.getFocusDomRefAsync())!, {
    target: {
      value: 'applications:\n- name: private\n  instances: 4\n  memory: 2G',
    },
  });
  expect(agent.snapshot()).toEqual([]);
  expect(store.get(guidedAnswersAtom)?.apps[0].name).not.toBe('private');
  await user.click(screen.getByLabelText('Use These Applications'));
  expect(store.get(guidedAnswersAtom)?.apps).toEqual([
    { name: 'private', instances: 4, memoryMb: 2048 },
  ]);
});
