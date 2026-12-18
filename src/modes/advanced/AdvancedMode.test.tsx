// @vitest-environment jsdom
import type { ReactNode } from 'react';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createAgent } from '@ui-sdk/react/agent';
import { Provider, createStore } from 'jotai';
import { afterEach, expect, test, vi } from 'vite-plus/test';
import {
  configSnapshotAtom,
  DEFAULT_SNAPSHOT,
} from '../../state/configSnapshot';
import { modeAtom } from '../../state/modeState';
import { additionalMachineSetupState } from '../../state/nodes/machineSetupState';
import { syncConfigWithUrl } from '../../state/urlSync';
import { allow, pageAgent } from '../../ui/agent/policy';
import { Notifications } from '../../ui/overlays/Toast';
import AdvancedMode from './AdvancedMode';

vi.mock('@ui5/webcomponents-react', () => ({
  Bar: ({
    startContent,
    endContent,
  }: {
    startContent: ReactNode;
    endContent: ReactNode;
  }) => (
    <>
      {startContent}
      {endContent}
    </>
  ),
  DynamicPage: ({
    children,
    footerArea,
  }: {
    children: ReactNode;
    footerArea: ReactNode;
  }) => (
    <>
      {children}
      {footerArea}
    </>
  ),
  Card: 'ui5-card',
  Tag: 'ui5-tag',
  Title: 'ui5-title',
  Icon: 'ui5-icon',
  MessageStrip: 'ui5-message-strip',
  ObjectStatus: 'ui5-object-status',
}));
const agent = pageAgent(createAgent({ allow }));

let stop: (() => void) | undefined;
afterEach(() => {
  stop?.();
  cleanup();
  history.replaceState(null, '', '/');
  vi.restoreAllMocks();
});

function openPage() {
  const store = createStore();
  history.replaceState(null, '', '/#mode=advanced');
  stop = syncConfigWithUrl(store);
  render(
    <Provider store={store}>
      <AdvancedMode />
      <Notifications />
    </Provider>,
  );
  return store;
}

test('adding a pool focuses its machine type and removing another keeps its edits', async () => {
  const user = userEvent.setup();
  const store = openPage();
  const press = { ref: 'Add Pool', action: 'press' };
  expect(await agent.act({ steps: [press] })).toMatchObject({ ok: true });
  expect(document.activeElement).toBe(
    screen.getByRole('radio', { name: 'General Purpose', checked: true }),
  );
  await user.click(screen.getByRole('button', { name: 'Add Pool' }));
  const result = await agent.act({
    steps: [
      {
        ref: 'Additional Pool 2 Machine Type',
        action: 'setValue',
        args: ['Compute Optimized'],
      },
      {
        ref: 'Additional Pool 2 VM Size',
        action: 'setValue',
        args: ['4 CPU - 8GiB RAM'],
      },
    ],
  });
  expect(result).toMatchObject({ ok: true });
  expect(agent.snapshot().map(({ label }) => label)).toContain(
    'How Additional Pool 2 Is Priced',
  );
  const retained = store.get(additionalMachineSetupState)[1];
  expect(retained.VMSize.value).toBe('4 CPU - 8GiB RAM');
  await user.click(
    screen.getByRole('button', { name: 'Delete Additional Pool 1' }),
  );
  expect(store.get(additionalMachineSetupState)).toEqual([retained]);
  expect(
    agent.snapshot().find((item) => item.label === 'Additional Pool 1 VM Size')
      ?.value,
  ).toBe(retained.VMSize.value);
  expect(
    screen.getByRole('combobox', { name: 'Additional Pool 1 VM Size' })
      .textContent,
  ).toContain('4 vCPU');
});

test('section jumps keep controls mounted and price the same edits that enter the link', async () => {
  const store = openPage();
  const pool = screen.getByRole('combobox', {
    name: 'Base Pool Estimated Load',
  });
  const result = await agent.act({
    steps: [
      { ref: 'Go to Billing', action: 'press' },
      { ref: 'Running time presets', action: 'setValue', args: ['168'] },
      { ref: 'Base Pool Estimated Load', action: 'setValue', args: ['12'] },
      {
        ref: 'Persistent Volumes: Your application data',
        action: 'setValue',
        args: [33],
      },
      {
        ref: 'Redis Cache Provisioned by Kyma (Legacy)',
        action: 'setValue',
        args: ['Standard1'],
      },
    ],
  });
  expect(result).toMatchObject({ ok: true });
  expect(document.activeElement?.id).toBe('billing-section');
  expect(pool.isConnected).toBe(true);
  expect(pool.textContent).toContain('Daily peaks');
  expect(store.get(configSnapshotAtom)).toMatchObject({
    hoursPerMonth: 168,
    storage: { standardGib: 65 },
    redisTier: 'Standard1',
    pools: [{ loadPercent: 12 }],
  });
  expect(location.hash).toContain('config=');
  expect(
    agent.snapshot().find((item) => item.component === 'estimate')?.value,
  ).toContain('per week');
});

test('Custom load can match a preset until an external reset selects the default', async () => {
  const store = openPage();
  const result = await agent.act({
    steps: [
      { ref: 'Base Pool Estimated Load', action: 'setValue', args: ['custom'] },
      {
        ref: 'Base Pool Share of Time at Maximum',
        action: 'setValue',
        args: [30],
      },
    ],
  });
  expect(result).toMatchObject({ ok: true });
  const select = screen.getByRole('combobox', {
    name: 'Base Pool Estimated Load',
  });
  expect(select.textContent).toContain('Custom');
  expect(store.get(configSnapshotAtom).pools[0].loadPercent).toBe(30);
  await userEvent.setup().click(screen.getByRole('button', { name: 'Reset' }));
  expect(select.textContent).toContain('Steady');
  expect(document.getElementById('base-pool-load-percent')).toBeNull();
});

test('Reset, Undo and browser Back preserve the configuration and exports stay manual', async () => {
  const user = userEvent.setup();
  const store = openPage();
  await user.click(screen.getByRole('radio', { name: '1 Week' }));
  const edited = store.get(configSnapshotAtom);
  expect(edited.hoursPerMonth).toBe(168);
  await user.click(screen.getByRole('button', { name: 'Reset' }));
  expect(store.get(configSnapshotAtom)).toEqual(DEFAULT_SNAPSHOT);
  history.back();
  await waitFor(() => expect(store.get(configSnapshotAtom)).toEqual(edited));
  await user.click(screen.getByRole('button', { name: 'Reset' }));
  await user.click(await screen.findByRole('button', { name: 'Undo' }));
  expect(store.get(configSnapshotAtom)).toEqual(edited);
  await user.click(screen.getByRole('button', { name: 'Share' }));
  for (const name of ['CSV', 'Excel (XLSX)']) {
    expect(screen.getByRole('menuitem', { name })).toBeTruthy();
  }
  expect(
    agent
      .snapshot()
      .some(({ label }) =>
        ['Share', 'Reset', 'CSV', 'Excel (XLSX)'].includes(label ?? ''),
      ),
  ).toBe(false);
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  await user.click(screen.getByRole('menuitem', { name: 'Explain Examples' }));
  expect(store.get(modeAtom)).toBe('explain-examples');
});

test('compact layout advertises only the visible estimate before and during the breakdown', async () => {
  const user = userEvent.setup();
  const media = window.matchMedia;
  vi.spyOn(window, 'matchMedia').mockImplementation((query) =>
    Object.assign(media(query), { matches: query.includes('max-width') }),
  );
  openPage();
  const estimates = () =>
    agent.snapshot().filter((item) => item.component === 'estimate');
  expect(estimates()).toHaveLength(1);
  const initial = estimates()[0].value;
  expect(
    await agent.act({ steps: [{ ref: 'Cost Breakdown', action: 'press' }] }),
  ).toMatchObject({ ok: true });
  await screen.findByRole('dialog', { name: 'Cost Breakdown' });
  expect(estimates()).toMatchObject([{ value: initial }]);
  await user.keyboard('{Escape}');
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(estimates()).toMatchObject([{ value: initial }]);
  await user.click(screen.getByRole('button', { name: 'More Actions' }));
  expect(screen.getByRole('menuitem', { name: 'Reset' })).toBeTruthy();
  expect(
    screen.getByRole('menuitem', { name: 'Explain Examples' }),
  ).toBeTruthy();
});
