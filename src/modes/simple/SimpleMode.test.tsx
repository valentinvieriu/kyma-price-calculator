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
import { startApplicationsAtom } from './guidedActions';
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

test('a Cloud Foundry link opens the same editable applications and layout', async () => {
  const store = createStore();
  store.set(guidedAnswersAtom, startingAnswers('cloud-foundry'));
  render(
    <Provider store={store}>
      <SettingsProvider>
        <SimpleMode />
      </SettingsProvider>
    </Provider>,
  );
  expect(screen.getByText('3 nodes × 8 GiB')).toBeTruthy();
  expect(screen.getByText('2,48 GiB spare in total')).toBeTruthy();
  expect(screen.getByText(/3 applications · 12 GiB memory/)).toBeTruthy();
  expect(screen.queryByText(/Paste from Cloud Foundry/)).toBeNull();
  await change('CPU for application 1', '2');
  expect(screen.getByText('3 nodes × 16 GiB')).toBeTruthy();
  expect(screen.getByText('26,48 GiB spare in total')).toBeTruthy();
  expect(
    screen.getByText(/We sized the cluster for 6 running instances/),
  ).toBeTruthy();
  await change('Load', '12');
  expect(control('Peak Demand')).toBeUndefined();
  expect(
    await agent.act({
      steps: [
        {
          ref: control('Optional Settings').ref,
          action: 'setOpen',
          args: [true],
        },
      ],
    }),
  ).toMatchObject({ ok: true });
  await change('Peak Demand', '3');
  expect(screen.getByText('26,48 GiB spare at normal load')).toBeTruthy();
  act(() => store.set(storageItemsState, storageOf({ nfs: [32] })));
  expect(screen.getByText('Estimate from Advanced')).toBeTruthy();
  expect(screen.queryByText(/GiB spare/)).toBeNull();
});

test('the priority compares a shared pool with HA on dedicated application nodes', async () => {
  const store = createStore();
  store.set(startApplicationsAtom);
  render(
    <Provider store={store}>
      <SettingsProvider>
        <SimpleMode />
      </SettingsProvider>
    </Provider>,
  );
  expect(control('Sizing priority').value).toBe('cost');
  expect(screen.getByText(/Dedicated app nodes cost about/)).toBeTruthy();
  expect(screen.queryByText('Samples')).toBeNull();
  expect(control('Copies of application 1')).toBeUndefined();
  await change('Sizing priority', 'resilience');
  expect(screen.getAllByText('3 running')).toHaveLength(2);
  expect(control('CPU for application 1').value).toBe('0.25');
  expect(screen.getByText(/app pool for 6 running instances/)).toBeTruthy();
  expect(screen.getByText('Kyma base nodes')).toBeTruthy();
  expect(screen.getByText('Dedicated app nodes')).toBeTruthy();
  expect(screen.getByText('Zone 3')).toBeTruthy();
  expect(store.get(totalCostsAtom).CU).toBeCloseTo(1555.2);
  await change('Sizing priority', 'cost');
  expect(screen.queryByText('3 running')).toBeNull();
  expect(screen.queryByText('Zone 3')).toBeNull();
  expect(store.get(guidedAnswersAtom)).toEqual(startingAnswers());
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
  store.set(startApplicationsAtom);
  const user = userEvent.setup();
  render(
    <Provider store={store}>
      <SettingsProvider>
        <SimpleMode />
      </SettingsProvider>
    </Provider>,
  );
  expect(control('How to size the applications')).toBeUndefined();
  expect(screen.queryByText('Total Memory')).toBeNull();
  expect(control('Data Your Applications Keep on Disk')).toBeUndefined();
  expect(
    document.querySelectorAll('.guided-list-choice .kpc-line-micro-chart'),
  ).toHaveLength(4);
  expect(screen.getByText(/About 4 hours each weekday/)).toBeTruthy();
  expect(screen.queryByText('Next Step')).toBeNull();
  expect(screen.queryByText('Review')).toBeNull();
  expect(screen.queryByLabelText('Start Over')).toBeNull();
  expect(control('Fine-Tune in Advanced')).toBeDefined();
  expect(control('Current estimate').value).toContain('Estimated Cost');
  const app = document.querySelector<InputDomRef>('#guided-app-0-name')!;
  expect(app.accessibleName).toBe('Name of application 1');
  fireEvent.input((await app.getFocusDomRefAsync())!, {
    target: { value: 'private' },
  });
  expect(JSON.stringify(agent.snapshot())).not.toMatch(
    /private|Import Applications|Remove|Start Over/,
  );
  await change('CPU for application 1', '2');
  await change('Memory for application 1', '2048');
  expect(store.get(guidedAnswersAtom)?.apps[0]).toMatchObject({
    name: 'private',
    instances: 1,
    vcpus: 2,
    memoryMb: 2048,
  });
  await change('Load', '30');
  await change('Storage for application 1 in GiB', 250);
  expect(store.get(configSnapshotAtom).storage.volumes).toEqual([250]);
  expect(
    await agent.act({
      steps: [
        {
          ref: control('Optional Settings').ref,
          action: 'setOpen',
          args: [true],
        },
      ],
    }),
  ).toMatchObject({ ok: true });
  await change('Kyma Modules', 'default');
  await change('Kyma Modules', 'minimal');
  expect(control('Current estimate').value).toContain('Estimated Cost');
  expect(store.get(guidedAnswersAtom)).toMatchObject({
    peakFactor: 2,
    loadPercent: 30,
    dataGib: 0,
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
  expect(control('CPU for application 1').value).toBe('2');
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
  store.set(startApplicationsAtom);
  const user = userEvent.setup();
  render(
    <Provider store={store}>
      <SettingsProvider>
        <SimpleMode />
      </SettingsProvider>
    </Provider>,
  );
  expect(control('Load').value).toBe('steady');
  expect(control('Fine-Tune in Advanced')).toBeDefined();
  await change('Storage for application 2 in GiB', 48);
  const estimates = () =>
    agent.snapshot().filter((item) => item.component === 'estimate');
  expect(estimates()).toHaveLength(1);
  const { value } = estimates()[0];
  expect(value).toContain(formatCurrency(store.get(totalCostsAtom).CC));
  await change('Your Estimate');
  expect(
    screen.getByText(/We sized the cluster for 2 running instances/),
  ).toBeTruthy();
  expect(estimates().map((item) => item.value)).toEqual([value]);
  expect(control('Fine-Tune in Advanced')).toBeUndefined();
  await user.keyboard('{Escape}');
  await waitFor(() => expect(control('Fine-Tune in Advanced')).toBeDefined());
  expect(control('Storage for application 2 in GiB').value).toBe(48);
});

test('Cloud Foundry paste stays manual until the reviewed apps are accepted', async () => {
  const store = createStore();
  store.set(startApplicationsAtom);
  const user = userEvent.setup();
  render(
    <Provider store={store}>
      <SettingsProvider>
        <SimpleMode />
      </SettingsProvider>
    </Provider>,
  );
  await user.click(screen.getByLabelText('Import Applications with AI'));
  const input = document.querySelector<TextAreaDomRef>('#guided-import-text')!;
  expect(input.accessibleName).toBe(
    'Application description, Cloud Foundry configuration or repository URL',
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
    { name: 'private', instances: 4, vcpus: 0.5, memoryMb: 2048 },
  ]);
});
