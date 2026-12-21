// @vitest-environment jsdom
import type { ButtonDomRef } from '@ui5/webcomponents-react/Button';
import type { MenuItemDomRef } from '@ui5/webcomponents-react/MenuItem';
import type { SelectDomRef } from '@ui5/webcomponents-react/Select';
import type { TextAreaDomRef } from '@ui5/webcomponents-react/TextArea';
import type { ReactNode } from 'react';
import {
  act,
  cleanup,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createAgent } from '@ui-sdk/react/agent';
import { Provider, createStore } from 'jotai';
import { afterEach, expect, test, vi } from 'vite-plus/test';
import {
  configSnapshotAtom,
  DEFAULT_SNAPSHOT,
} from '../../state/configSnapshot';
import { modeAtom } from '../../state/modeState';
import { scenarioCategoriesAtom } from '../../state/costState';
import {
  additionalMachineSetupState,
  baseMachineSetupState,
} from '../../state/nodes/machineSetupState';
import { syncConfigWithUrl } from '../../state/urlSync';
import { allow, pageAgent } from '../../ui/agent/policy';
import { SettingsProvider } from '../../components/Settings/SettingsDialog';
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

function poolMenu(title: string) {
  return document.querySelector<ButtonDomRef>(
    `ui5-button[accessible-name="${title} Actions"]`,
  )!;
}

function menuItem(text: string) {
  return document.querySelector<MenuItemDomRef>(
    `ui5-menu[open] ui5-menu-item[text="${text}"]`,
  );
}

function openPage() {
  const store = createStore();
  history.replaceState(null, '', '/#mode=advanced');
  stop = syncConfigWithUrl(store);
  render(
    <Provider store={store}>
      <SettingsProvider>
        <AdvancedMode />
      </SettingsProvider>
    </Provider>,
  );
  return store;
}

async function setProvisioning(open: boolean) {
  expect(
    await agent.act({
      steps: [
        { ref: 'Provision This Cluster', action: 'setOpen', args: [open] },
      ],
    }),
  ).toMatchObject({ ok: true });
}

async function chooseRegion(region: string, area = 'Central Europe') {
  for (const step of [
    { ref: 'Cloud & Region', action: 'press', args: [] },
    { ref: 'Map Area', action: 'setValue', args: [area] },
    { ref: 'Cluster Region', action: 'setValue', args: [region] },
  ]) {
    expect(await agent.act({ steps: [step] })).toMatchObject({ ok: true });
  }
}

test('Estimated Cost labels the tab once and keeps the selected scenario across views', async () => {
  openPage();
  const control = (name: string) =>
    agent.snapshot().find(({ label }) => label === name);
  const choose = (ref: string, value: string) =>
    agent.act({ steps: [{ ref, action: 'setValue', args: [value] }] });
  expect(control('Estimate view')?.items).toEqual([
    { value: 'pricing', label: 'Estimated Cost' },
    { value: 'architecture', label: 'Architecture' },
  ]);
  const total = screen.getByRole('group', { name: 'Current estimate' });
  expect(total.textContent).not.toContain('Estimated Cost');
  expect((await choose('Autoscaling scenario', 'max')).ok).toBe(true);
  const maximum = control('Current estimate')?.value;
  expect(maximum).toContain('Maximum Cost');

  expect((await choose('Estimate view', 'architecture')).ok).toBe(true);
  expect(screen.queryByRole('group', { name: 'Current estimate' })).toBeNull();
  expect(screen.queryByText('Kyma Runtime')).toBeNull();
  expect(control('View Architecture Full Screen')).toBeDefined();
  expect(control('Current estimate')).toBeUndefined();
  expect(control('Edit Pricing')).toBeUndefined();
  expect(control('How This Is Calculated')).toBeUndefined();

  expect((await choose('Estimate view', 'pricing')).ok).toBe(true);
  expect(control('View Architecture Full Screen')).toBeUndefined();
  expect(control('Current estimate')?.value).toBe(maximum);
  expect(control('Autoscaling scenario')?.value).toBe('max');
});

test('Architecture updates attachments and shared paths after external edits', async () => {
  const store = openPage();
  const original = location.hash;
  const choose = (ref: string, value: string) =>
    agent.act({ steps: [{ ref, action: 'setValue', args: [value] }] });
  expect((await choose('Estimate view', 'architecture')).ok).toBe(true);
  const figure = screen.getByRole('figure', { name: 'Cluster architecture' });
  const graph = within(figure);
  expect(graph.getByText('3–20 nodes')).toBeTruthy();
  expect(graph.queryByText(/Shared Across/)).toBeNull();
  expect(agent.snapshot().some((c) => c.label === 'Autoscaling scenario')).toBe(
    false,
  );
  expect(graph.getByText('3 zones (HA)')).toBeTruthy();
  expect(
    agent.snapshot().some(({ label }) => label === 'Availability Zones'),
  ).toBe(false);
  expect(location.hash).toBe(original);

  const base = DEFAULT_SNAPSHOT.pools[0];
  act(() =>
    store.set(configSnapshotAtom, {
      ...DEFAULT_SNAPSHOT,
      pools: [
        { ...base, maxNodes: 3, autoscaling: false },
        {
          ...base,
          nodes: 1,
          haZones: false,
          maxNodes: 6,
          vmSize: '8 CPU - 32GiB RAM',
          extraVolumeGib: 32,
        },
      ],
      storage: { volumes: [64, 128], shares: [32, 96], snapshots: [64] },
      redis: ['Standard1'],
    }),
  );
  const fixed = graph.getByRole('group', { name: 'Base Pool' });
  const scaling = graph.getByRole('group', { name: 'Additional Pool 1' });
  expect(fixed.textContent).toContain('3 fixed nodes');
  expect(fixed.textContent).toContain('80 GiB local disk');
  expect(scaling.textContent).toContain('1–6 nodes');
  expect(scaling.textContent).toContain('112 GiB local disk');
  expect(fixed.textContent).toContain('Zone C, 1 fixed node');
  expect(scaling.textContent).toContain('1 zone');
  expect(scaling.textContent).not.toContain('Zone C');
  expect(scaling.textContent).not.toContain('-0');
  expect(scaling.querySelectorAll('.node-mark.scale-out')).toHaveLength(1);
  expect(scaling.querySelector('.unmounted-nodes')?.textContent).toBe('×5');
  expect(fixed.querySelectorAll('.node-mark.scale-out')).toHaveLength(0);
  expect(scaling.style.getPropertyValue('--node-height')).not.toBe(
    fixed.style.getPropertyValue('--node-height'),
  );
  expect(graph.getByText('Shared Across Pools')).toBeTruthy();
  expect(graph.getByText('2 NFS shares')).toBeTruthy();
  expect(graph.getByText('1 Redis cache')).toBeTruthy();
  expect(graph.getByText('2 persistent volumes · 192 GiB')).toBeTruthy();
  expect(graph.getByText('1 snapshot · 64 GiB')).toBeTruthy();
  for (const pool of [fixed, scaling]) {
    expect(
      within(pool).getByRole('img', { name: /Example for node 1 with Volume/ }),
    ).toBeTruthy();
    expect(pool.textContent).not.toMatch(
      /NFS|Redis|persistent volume|snapshot/,
    );
  }
  act(() => store.set(configSnapshotAtom, DEFAULT_SNAPSHOT));
  expect(
    graph.queryByText(/NFS|Redis|Shared Across|Additional Pool/),
  ).toBeNull();
  expect((await choose('Estimate view', 'pricing')).ok).toBe(true);
  expect(figure.isConnected).toBe(false);
  expect(agent.snapshot().some((c) => c.label === 'Autoscaling scenario')).toBe(
    true,
  );
});

test('free services expose bounded counts and never change Redis or the estimate', async () => {
  const store = openPage();
  const set = (ref: string, value: string | number) =>
    agent.act({ steps: [{ ref, action: 'setValue', args: [value] }] });
  const waf = 'Web Application Firewall (WAF)';
  const vpc = 'VPC Peering';
  const control = (name: string) =>
    agent.snapshot().find(({ label }) => label === name);
  const services = within(document.getElementById('services-section')!);
  expect(services.getAllByText('Free')).toHaveLength(2);
  expect(control('WAF Policies')).toBeUndefined();
  expect(control('VPC Peerings')).toBeUndefined();
  expect(
    await agent.act({ steps: [{ ref: 'Add Redis Cache', action: 'press' }] }),
  ).toMatchObject({ ok: true });
  const before = store.get(scenarioCategoriesAtom);
  const original = location.hash;
  for (const [service, quantity] of [
    [waf, 'WAF Policies'],
    [vpc, 'VPC Peerings'],
  ]) {
    const on = control(service)?.items?.find(({ label }) => label === 'On');
    expect(on).toBeDefined();
    expect((await set(service, on!.value)).ok).toBe(true);
    expect(control('Estimate view')?.value).toBe('pricing');
    expect(control(quantity)).toMatchObject({
      component: 'number-input',
      value: 1,
      min: 1,
      max: 10,
      step: 1,
    });
    expect((await set(quantity, 0)).ok).toBe(false);
    expect((await set(quantity, 10)).ok).toBe(true);
    expect((await set(quantity, 11)).ok).toBe(false);
    expect(control(quantity)?.value).toBe(10);
  }
  expect(services.getAllByText('10 of 10 · Limit reached')).toHaveLength(2);
  expect((await set('Estimate view', 'architecture')).ok).toBe(true);
  const graph = within(
    screen.getByRole('figure', { name: 'Cluster architecture' }),
  );
  expect(graph.getByText('10 policies')).toBeTruthy();
  expect(graph.getByText('10 peer VPCs')).toBeTruthy();

  expect((await set(waf, 'off')).ok).toBe(true);
  expect(control('WAF Policies')).toBeUndefined();
  expect(graph.queryByText('WAF')).toBeNull();
  expect(graph.getByText('10 peer VPCs')).toBeTruthy();
  expect((await set(waf, 'on')).ok).toBe(true);
  expect(control('WAF Policies')?.value).toBe(10);
  expect((await set('Estimate view', 'pricing')).ok).toBe(true);
  expect((await set('WAF Policies', 1)).ok).toBe(true);
  expect((await set('VPC Peerings', 3)).ok).toBe(true);
  const free = within(
    screen.getByRole('list', { name: 'Free network services' }),
  );
  expect(free.getByText('WAF · 1 policy')).toBeTruthy();
  expect(free.getByText('3 VPC peerings')).toBeTruthy();
  expect(free.getAllByText('Free')).toHaveLength(2);
  expect(store.get(scenarioCategoriesAtom)).toEqual(before);
  expect(location.hash).toBe(original);

  for (const service of [waf, vpc]) {
    expect((await set(service, 'off')).ok).toBe(true);
    expect(control('Estimate view')?.value).toBe('pricing');
  }
});

test('zone choices explain resilience and update the range and estimate immediately', async () => {
  const store = openPage();
  const zones = 'Additional Pool 1 Availability Zones';
  const press = (ref: string) =>
    agent.act({ steps: [{ ref, action: 'press' }] });
  const set = (ref: string, value: string | number) =>
    agent.act({ steps: [{ ref, action: 'setValue', args: [value] }] });
  expect((await press('Add Pool')).ok).toBe(true);
  expect((await set('Additional Pool 1 Maximum Nodes', 6)).ok).toBe(true);
  expect((await set('Additional Pool 1 Extra Disk per Node', 32)).ok).toBe(
    true,
  );
  expect((await set('Additional Pool 1 Estimated Load', '30')).ok).toBe(true);
  const range = () => store.get(configSnapshotAtom).pools[1];
  const cost = () => store.get(scenarioCategoriesAtom).estimated.totalCosts.CU;
  const before = cost();
  const original = location.hash;
  expect(range()).toMatchObject({ haZones: false, nodes: 1, maxNodes: 6 });
  expect(screen.getByText('Can scale to zero')).toBeTruthy();
  expect(screen.getByText(/apps running only in this pool/)).toBeTruthy();
  expect((await set(zones, 'three')).ok).toBe(true);
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(screen.getByText('Minimum 3 nodes')).toBeTruthy();
  expect(screen.queryByText(/apps running only in this pool/)).toBeNull();
  expect(
    screen.getByText(/Run copies of your app in different zones/),
  ).toBeTruthy();
  // 1.4 more average nodes at 0.36 CU/h plus 0.02 CU/h extra disk.
  expect(cost() - before).toBeCloseTo(383.04);
  expect(range()).toMatchObject({
    haZones: true,
    nodes: 3,
    maxNodes: 6,
    loadPercent: 30,
  });
  expect(location.hash).not.toBe(original);
  expect(
    screen.queryByRole('figure', { name: 'Cluster architecture' }),
  ).toBeNull();
  expect((await set('Estimate view', 'architecture')).ok).toBe(true);
  const diagram = screen.getByRole('group', { name: 'Additional Pool 1' });
  expect(diagram.textContent).toContain('Zone C, 1–2 nodes');
  expect(diagram.querySelectorAll('.node-mark.scale-out')).toHaveLength(3);
  expect((await press(`About ${zones}`)).ok).toBe(true);
  expect(screen.getByText(/For high availability \(HA\)/)).toBeTruthy();
  expect((await set(zones, 'one')).ok).toBe(true);
  expect(range()).toMatchObject({ haZones: false, nodes: 3, maxNodes: 6 });
  expect(screen.getByText(/apps running only in this pool/)).toBeTruthy();
  expect(diagram.textContent).not.toContain('Zone C');
  expect((await set('Additional Pool 1 Minimum Nodes', 0)).ok).toBe(true);
  expect(range()).toMatchObject({ haZones: false, nodes: 0, maxNodes: 6 });
  expect(diagram.querySelectorAll('.node-mark.scale-out')).toHaveLength(6);
});

test('a region change keeps incompatible placement visible until explicitly resolved', async () => {
  const store = openPage();
  const base = DEFAULT_SNAPSHOT.pools[0];
  const worker = {
    ...base,
    machineType: 'Compute Optimized',
    vmSize: '2 CPU - 4GiB RAM',
    haZones: true,
  };
  act(() =>
    store.set(configSnapshotAtom, {
      ...DEFAULT_SNAPSHOT,
      pools: [base, worker],
    }),
  );
  const hash = location.hash;
  const ref = 'Additional Pool 1 Availability Zones';
  const choose = (value: string) =>
    agent.act({ steps: [{ ref, action: 'setValue', args: [value] }] });
  await chooseRegion('eu-south-1');
  expect(screen.getByText('3 zones unavailable')).toBeTruthy();
  expect(screen.queryByText(/Run copies of your app/)).toBeNull();
  expect(location.hash).toBe(hash);
  expect(store.get(configSnapshotAtom).pools[1]).toEqual(worker);
  await setProvisioning(true);
  expect(
    screen.getByText(/Three zones are unavailable for this machine/),
  ).toBeTruthy();
  expect((await choose('one')).ok).toBe(true);
  expect((await choose('three')).ok).toBe(false);
  expect(store.get(configSnapshotAtom).pools[1]).toEqual({
    ...worker,
    haZones: false,
  });
  await chooseRegion('eu-central-1');
  expect((await choose('three')).ok).toBe(true);
  expect(store.get(configSnapshotAtom).pools[1]).toEqual(worker);
});

test('the third charge replaces the category rows with a flow even within one category', async () => {
  const user = userEvent.setup();
  openPage();
  const rows = () => document.querySelector('#cost-summary .cost-split-lines');
  const chart = () => screen.queryByRole('img', { name: /^Cost flow:/ });
  expect(rows()).toBeTruthy();
  expect(chart()).toBeNull();

  await user.click(screen.getByLabelText('Add Pool'));
  expect(rows()).toBeTruthy();
  expect(chart()).toBeNull();
  expect(
    agent.snapshot().some(({ label }) => label === 'How This Is Calculated'),
  ).toBe(true);

  const result = await agent.act({
    steps: [{ ref: 'Autoscaling scenario', action: 'setValue', args: ['max'] }],
  });
  expect(result.ok).toBe(true);
  expect(rows()).toBeNull();
  expect(chart()?.getAttribute('aria-label')).toMatch(
    /Base Pool .*Base Pool Scale-Out .*Additional Pool 1 /,
  );
  expect(chart()?.querySelector('.cost-sankey-total')).toBeNull();

  await user.click(screen.getByText('Minimum'));
  expect(chart()).toBeNull();
  expect(rows()).toBeTruthy();
});

test('the estimate shows pricing and opens the calculation and help in a dialog', async () => {
  openPage();
  const summary = within(document.getElementById('cost-summary')!);
  expect(summary.getByText('720 h · 1,00 EUR/CU')).toBeTruthy();
  expect(summary.queryByText('SAP Metering Guide')).toBeNull();
  expect(summary.queryByText('Assumptions and Notes')).toBeNull();
  const result = await agent.act({
    steps: [
      { ref: 'Edit Pricing', action: 'press' },
      { ref: 'Running time presets', action: 'setValue', args: ['168'] },
      { ref: 'Settings', action: 'setOpen', args: [false] },
      { ref: 'How This Is Calculated', action: 'press' },
    ],
  });
  expect(result.ok).toBe(true);
  expect(summary.getByText('168 h · 1,00 EUR/CU')).toBeTruthy();
  const how = within(
    await screen.findByLabelText('How This Is Calculated', {
      selector: 'ui5-dialog',
    }),
  );
  expect(how.getByText('168 h')).toBeTruthy();
  expect(how.getByText('1,00 EUR/CU')).toBeTruthy();
  expect(how.getByText('SAP Metering Guide').getAttribute('target')).toBe(
    '_blank',
  );
  await userEvent.setup().click(how.getByText('Assumptions and Notes'));
  await waitFor(() => expect(document.activeElement?.id).toBe('assumptions'));
});

test('one machine choice updates both family and size and survives pool removal', async () => {
  const user = userEvent.setup();
  const store = openPage();
  const press = { ref: 'Add Pool', action: 'press' };
  expect(await agent.act({ steps: [press] })).toMatchObject({ ok: true });
  const control = screen.getByLabelText<SelectDomRef>(
    'Additional Pool 1 Machine',
  );
  await waitFor(() => expect(document.activeElement).toBe(control));
  expect(control.selectedOption?.textContent).toContain('General Purpose');
  await user.keyboard('{ArrowUp}');
  await waitFor(() =>
    expect(store.get(configSnapshotAtom).pools[1]).toMatchObject({
      machineType: 'Compute Optimized',
      vmSize: '2 CPU - 4GiB RAM',
    }),
  );
  expect(
    agent.snapshot().find((item) => item.label === 'Additional Pool 1 Machine')
      ?.value,
  ).toBe('Compute Optimized · 2 CPU - 4GiB RAM');
  await user.click(screen.getByLabelText('Add Pool'));
  const result = await agent.act({
    steps: [
      {
        ref: 'Additional Pool 2 Machine',
        action: 'setValue',
        args: ['Compute Optimized · 4 CPU - 8GiB RAM'],
      },
    ],
  });
  expect(result).toMatchObject({ ok: true });
  expect(agent.snapshot().map(({ label }) => label)).toContain(
    'How Additional Pool 2 Is Priced',
  );
  const retained = store.get(additionalMachineSetupState)[1];
  expect(retained.machineType.value).toBe('Compute Optimized');
  expect(retained.VMSize.value).toBe('4 CPU - 8GiB RAM');
  await user.click(poolMenu('Additional Pool 1'));
  const remove = menuItem('Delete Pool')!;
  await user.click((await remove.getFocusDomRefAsync())!);
  expect(store.get(additionalMachineSetupState)).toEqual([retained]);
  expect(
    agent.snapshot().find((item) => item.label === 'Additional Pool 1 Machine')
      ?.value,
  ).toBe('Compute Optimized · 4 CPU - 8GiB RAM');
  expect(
    screen.getByLabelText<SelectDomRef>('Additional Pool 1 Machine')
      .selectedOption?.textContent,
  ).toContain('4 vCPU');
});

test('a base pool refuses worker-only choices and the picker reflects a restored link', async () => {
  const store = openPage();
  const ref = 'Base Pool Machine';
  const initial = location.hash;
  const choice = 'Memory Intensive · 8 CPU - 64GiB RAM';
  const result = await agent.act({
    steps: [{ ref, action: 'setValue', args: [choice] }],
  });
  expect(result.ok).toBe(false);
  expect(location.hash).toBe(initial);
  const base = DEFAULT_SNAPSHOT.pools[0];
  act(() =>
    store.set(configSnapshotAtom, {
      ...DEFAULT_SNAPSHOT,
      pools: [
        base,
        {
          ...base,
          haZones: true,
          machineType: 'Memory Intensive',
          vmSize: '8 CPU - 64GiB RAM',
          extraVolumeGib: 45,
          loadPercent: 60,
        },
      ],
    }),
  );
  const worker = 'Additional Pool 1 Machine';
  const control = screen.getByLabelText<SelectDomRef>(worker);
  await waitFor(() => expect(control.selectedOption?.value).toBe(choice));
  expect(control.selectedOption?.textContent).not.toContain('AWS');
  await chooseRegion('eu-central-1');
  await waitFor(() =>
    expect(control.selectedOption?.textContent).toContain('AWS R8i'),
  );
  expect(
    (
      await agent.act({
        steps: [
          {
            ref: worker,
            action: 'setValue',
            args: ['General Purpose · 16 CPU - 64GiB RAM'],
          },
        ],
      })
    ).ok,
  ).toBe(true);
  expect(store.get(configSnapshotAtom).pools[1]).toEqual({
    ...base,
    haZones: true,
    vmSize: '16 CPU - 64GiB RAM',
    extraVolumeGib: 45,
    loadPercent: 60,
  });
});

test('the node range controls scaling and keeps the load when fixed', async () => {
  const store = openPage();
  const min = 'Base Pool Minimum Nodes';
  const max = 'Base Pool Maximum Nodes';
  const load = 'Base Pool Estimated Load';
  const set = async (ref: string, value: string | number) => {
    const result = await agent.act({
      steps: [{ ref, action: 'setValue', args: [value] }],
    });
    expect(result.ok).toBe(true);
  };
  expect(screen.getByText('720 h at 3 nodes')).toBeTruthy();
  await set(max, 10);
  await set(load, '60');
  const field = screen.getByLabelText<SelectDomRef>(load);
  const note = document.getElementById(
    field.getAttribute('aria-describedby')!,
  )!;
  expect(within(note).getByText('60 % at maximum')).toBeTruthy();
  expect(screen.getByText('432 h at 10 nodes')).toBeTruthy();
  expect(
    within(field).getByText('About 14 h at 10 nodes each day.'),
  ).toBeTruthy();
  await userEvent.setup().click(screen.getByLabelText(`About ${load}`));
  expect(
    screen.getByText(
      /10 nodes for 60 % of running hours and 3 nodes for the rest/,
    ),
  ).toBeTruthy();
  await set(load, 'custom');
  await set('Base Pool Share of Time at Maximum', 25);
  expect(screen.getByText('180 h at 10 nodes')).toBeTruthy();
  expect(screen.getByText(/4,75 nodes over 720 hours/)).toBeTruthy();

  await set(max, 3);
  expect(screen.getByText('Fixed size')).toBeTruthy();
  expect(screen.queryByLabelText(load)).toBeNull();
  expect(agent.snapshot().some((item) => item.label === load)).toBe(false);
  await set(min, 4);
  expect(agent.snapshot().find((item) => item.label === max)).toMatchObject({
    value: 4,
    min: 4,
  });
  expect(store.get(configSnapshotAtom).pools[0]).toMatchObject({
    nodes: 4,
    maxNodes: 4,
    autoscaling: false,
    loadPercent: 25,
  });

  await set(max, 8);
  expect(screen.getByText('Autoscaling')).toBeTruthy();
  expect(screen.getByText('180 h at 8 nodes')).toBeTruthy();
  await set('Base Pool Share of Time at Maximum', 30);
  await set(min, 8);
  expect(screen.queryByLabelText(load)).toBeNull();
  expect(screen.getByLabelText(max)).toBeTruthy();
  expect(screen.getByLabelText('Base Pool Extra Disk per Node')).toBeTruthy();
  await set(max, 9);
  expect(screen.getByText('216 h at 9 nodes')).toBeTruthy();
  expect(agent.snapshot().find((item) => item.label === load)?.value).toBe(
    'custom',
  );
});

test('a pool clones after itself and collapses without losing its fields', async () => {
  const user = userEvent.setup();
  const store = openPage();
  await user.click(poolMenu('Base Pool'));
  // The pool menu is manual: the agent sees neither its trigger nor its items.
  expect(agent.snapshot().some(({ label }) => label?.includes('Actions'))).toBe(
    false,
  );
  const clone = menuItem('Clone Pool')!;
  await user.click((await clone.getFocusDomRefAsync())!);
  const [copy] = store.get(additionalMachineSetupState);
  const base = store.get(baseMachineSetupState);
  expect(copy).toEqual({ ...base, haZones: true, id: copy.id });

  const content = document.getElementById('base-pool-content')!;
  const toggle = document.querySelector<ButtonDomRef>(
    'ui5-button[accessible-name="Base Pool"]',
  )!;
  expect(toggle.accessibilityAttributes?.expanded).toBe(true);
  await user.click(toggle);
  expect(content.hidden).toBe(true);
  expect(toggle.accessibilityAttributes?.expanded).toBe(false);
  expect(content.querySelector('#base-pool-vm-size')).toBeTruthy();
  await user.click(toggle);
  expect(content.hidden).toBe(false);
});

test('both pool editors limit the request to 100 GiB and keep whole GiB below the limit', async () => {
  const store = openPage();
  const set = (ref: string, value: number | string) =>
    agent.act({ steps: [{ ref, action: 'setValue', args: [value] }] });
  const base = 'Base Pool Extra Disk per Node';
  const worker = 'Additional Pool 1 Extra Disk per Node';
  expect(
    (await agent.act({ steps: [{ ref: 'Add Pool', action: 'press' }] })).ok,
  ).toBe(true);
  for (const label of [base, worker]) {
    expect(agent.snapshot().find((item) => item.label === label)).toMatchObject(
      {
        min: 0,
        max: 100,
        step: 1,
      },
    );
    expect((await set(label, 128)).ok).toBe(false);
    expect(agent.snapshot().find((item) => item.label === label)?.value).toBe(
      0,
    );
    expect((await set(label, 100)).ok).toBe(true);
  }
  const pools = () =>
    store.get(configSnapshotAtom).pools.map((pool) => pool.extraVolumeGib);
  expect(pools()).toEqual([100, 100]);
  expect((await set(worker, 97)).ok).toBe(true);
  expect(pools()).toEqual([100, 97]);
  await chooseRegion('eu-central-1');
  await setProvisioning(true);
  const preview = document.querySelector<TextAreaDomRef>('.provisioning-json')!;
  expect(JSON.parse(preview.value)).toMatchObject({
    additionalVolumeSizeGi: 100,
    additionalWorkerNodePools: [{ additionalVolumeSizeGi: 97 }],
  });
});

test('cluster and pool copies match the live preview, and invalid edits clear it', async () => {
  const user = userEvent.setup();
  const write = vi
    .spyOn(navigator.clipboard, 'writeText')
    .mockResolvedValue(undefined);
  const store = openPage();
  const preview = () =>
    document.querySelector<TextAreaDomRef>('.provisioning-json');
  expect(preview()).toBeNull();
  expect(screen.queryByText('Copy JSON')).toBeNull();
  expect(screen.getByText('All Providers')).toBeTruthy();
  await setProvisioning(true);
  const copy = screen.getByText<ButtonDomRef>('Copy JSON');
  expect(preview()).toBeNull();
  expect(copy.disabled).toBe(true);
  expect(JSON.stringify(agent.snapshot())).not.toMatch(
    /Copy JSON|Cluster Name|kyma-cluster/,
  );

  const hash = location.hash;
  expect(
    await agent.act({ steps: [{ ref: 'Provider Settings', action: 'press' }] }),
  ).toMatchObject({ ok: true });
  const plan = agent
    .snapshot()
    .find((item) => item.label === 'Cloud Provider')!;
  const azure = plan.items!.find((item) =>
    item.label.startsWith('Microsoft Azure'),
  )!;
  expect(
    await agent.act({
      steps: [{ ref: plan.ref, action: 'setValue', args: [azure.value] }],
    }),
  ).toMatchObject({ ok: true });
  expect(preview()).toBeNull();
  expect(
    await agent.act({
      steps: [
        { ref: 'Cluster Region', action: 'setValue', args: ['westeurope'] },
      ],
    }),
  ).toMatchObject({ ok: true });
  expect(location.hash).toBe(hash);
  expect(preview()?.readonly).toBe(true);
  expect(preview()?.value).toContain('Standard_D2s');

  const pool = DEFAULT_SNAPSHOT.pools[0];
  act(() =>
    store.set(configSnapshotAtom, {
      ...DEFAULT_SNAPSHOT,
      pools: [
        pool,
        { ...pool, haZones: false, nodes: 1, maxNodes: 4, extraVolumeGib: 33 },
      ],
      redis: ['Standard1'],
      storage: { volumes: [64], shares: [32], snapshots: [32] },
    }),
  );
  const json = preview()!.value;
  const worker = {
    name: 'worker-1',
    machineType: 'Standard_D2s',
    haZones: false,
    autoScalerMin: 1,
    autoScalerMax: 4,
    additionalVolumeSizeGi: 33,
  };
  expect(JSON.parse(json)).toEqual({
    name: 'kyma-cluster',
    region: 'westeurope',
    machineType: 'Standard_D2s',
    autoScalerMin: 3,
    autoScalerMax: 20,
    additionalWorkerNodePools: [worker],
    oidc: {
      list: [
        expect.objectContaining({
          issuerURL: 'https://kyma.accounts.ondemand.com',
        }),
      ],
    },
  });
  await user.click(copy);
  expect(write).toHaveBeenLastCalledWith(json);
  await user.click(poolMenu('Additional Pool 1'));
  await user.click((await menuItem('Copy Pool JSON')!.getFocusDomRefAsync())!);
  expect(JSON.parse(write.mock.calls[1][0])).toEqual(worker);

  await chooseRegion('chinanorth3', 'China');
  expect(preview()).toBeNull();
  expect(copy.disabled).toBe(true);
  expect(
    screen.getByText(/Additional Pool 1.*unavailable in chinanorth3/),
  ).toBeTruthy();
  await user.click(copy);
  expect(write).toHaveBeenCalledTimes(2);
  act(() => store.set(configSnapshotAtom, DEFAULT_SNAPSHOT));
  write.mockRejectedValueOnce(new Error('Clipboard denied'));
  await user.click(copy);
  expect(
    await screen.findByText(/Select the JSON in the preview/),
  ).toBeTruthy();
  expect(write).toHaveBeenLastCalledWith(preview()!.value);
});

test('section jumps open provisioning on request and preserve pool edits', async () => {
  const store = openPage();
  const pool = screen.getByLabelText<SelectDomRef>('Base Pool Estimated Load');
  // Both the already selected anchor and a new one should focus the destination.
  for (const id of [
    'node-pools-section',
    'storage-section',
    'services-section',
    'provision-section',
  ]) {
    expect(
      await agent.act({
        steps: [
          { ref: 'Configuration section', action: 'setValue', args: [id] },
        ],
      }),
    ).toMatchObject({ ok: true });
    await waitFor(() => expect(document.activeElement?.id).toBe(id));
    expect(screen.queryByText('Copy JSON') !== null).toBe(
      id === 'provision-section',
    );
  }
  await setProvisioning(false);
  expect(screen.queryByText('Copy JSON')).toBeNull();
  expect(location.hash).toBe('#mode=advanced');
  const result = await agent.act({
    steps: [
      { ref: 'Edit Pricing', action: 'press' },
      { ref: 'Running time presets', action: 'setValue', args: ['168'] },
      { ref: 'Price per CU', action: 'setValue', args: [0.8] },
      { ref: 'Settings', action: 'setOpen', args: [false] },
      { ref: 'Base Pool Estimated Load', action: 'setValue', args: ['12'] },
    ],
  });
  expect(result).toMatchObject({ ok: true });
  // Rows appear after Add renders, so their controls are found afterwards.
  for (const add of [
    'Add Persistent Volume',
    'Add Persistent Volume',
    'Add Redis Cache',
  ]) {
    expect(
      await agent.act({ steps: [{ ref: add, action: 'press' }] }),
    ).toMatchObject({ ok: true });
  }
  await waitFor(() =>
    expect(screen.getByLabelText('Persistent Volume 2 Size')).toBeTruthy(),
  );
  expect(
    await agent.act({
      steps: [
        { ref: 'Persistent Volume 2 Size', action: 'setValue', args: [33] },
        { ref: 'Redis Cache Tier', action: 'setValue', args: ['Standard2'] },
      ],
    }),
  ).toMatchObject({ ok: true });
  // Removing a row stays a manual action, like Delete Pool.
  expect(
    agent.snapshot().some(({ label }) => label?.startsWith('Remove ')),
  ).toBe(false);
  expect(pool.isConnected).toBe(true);
  await waitFor(() =>
    expect(pool.selectedOption?.textContent).toContain('Daily peaks'),
  );
  expect(store.get(configSnapshotAtom)).toMatchObject({
    hoursPerMonth: 168,
    conversionRate: 0.8,
    storage: { volumes: [32, 33], shares: [], snapshots: [] },
    redis: ['Standard2'],
    pools: [{ loadPercent: 12 }],
  });
  expect(location.hash).toContain('config=');
  expect(
    agent.snapshot().find((item) => item.component === 'estimate')?.value,
  ).toContain('per week');

  // By hand, Remove takes the row out and focus moves to the next one.
  const user = userEvent.setup();
  await user.click(
    document.querySelector<ButtonDomRef>(
      'ui5-button[accessible-name="Remove Persistent Volume 1"]',
    )!,
  );
  expect(store.get(configSnapshotAtom).storage.volumes).toEqual([33]);
  await waitFor(() =>
    expect(document.activeElement?.id).toBe('persistent-volume-0'),
  );
  await user.click(
    document.querySelector<ButtonDomRef>(
      'ui5-button[accessible-name="Remove Redis Cache"]',
    )!,
  );
  expect(store.get(configSnapshotAtom).redis).toEqual([]);
  await waitFor(() => expect(document.activeElement?.id).toBe('redis-add'));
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
  const select = screen.getByLabelText<SelectDomRef>(
    'Base Pool Estimated Load',
  );
  await waitFor(() =>
    expect(select.selectedOption?.textContent).toContain('Custom'),
  );
  expect(store.get(configSnapshotAtom).pools[0].loadPercent).toBe(30);
  await userEvent.setup().click(screen.getByLabelText('Reset'));
  await waitFor(() =>
    expect(select.selectedOption?.textContent).toContain('Steady'),
  );
  expect(document.getElementById('base-pool-load-percent')).toBeNull();
});

test('Reset, Undo and browser Back preserve the configuration and exports stay manual', async () => {
  const user = userEvent.setup();
  const store = openPage();
  await user.click(screen.getByLabelText('Edit Pricing'));
  await user.click(screen.getByText('1 Week'));
  await user.click(screen.getByText('Close'));
  const edited = store.get(configSnapshotAtom);
  expect(edited.hoursPerMonth).toBe(168);
  await user.click(screen.getByLabelText('Reset'));
  expect(store.get(configSnapshotAtom)).toEqual(DEFAULT_SNAPSHOT);
  history.back();
  await waitFor(() => expect(store.get(configSnapshotAtom)).toEqual(edited));
  await user.click(screen.getByLabelText('Reset'));
  await user.click(await screen.findByText('Undo'));
  expect(store.get(configSnapshotAtom)).toEqual(edited);
  await user.click(screen.getByText('Share'));
  for (const name of ['CSV', 'Excel (XLSX)']) {
    expect(menuItem(name)).toBeTruthy();
  }
  expect(
    agent
      .snapshot()
      .some(({ label }) =>
        ['Share', 'Reset', 'CSV', 'Excel (XLSX)'].includes(label ?? ''),
      ),
  ).toBe(false);
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  const examples = menuItem('Explain Examples')!;
  await user.click((await examples.getFocusDomRefAsync())!);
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
  await screen.findByLabelText('Cost Breakdown', { selector: 'ui5-dialog' });
  expect(estimates()).toMatchObject([{ value: initial }]);
  await user.click(screen.getByLabelText('Edit Pricing'));
  expect(estimates()).toMatchObject([{ value: initial }]);
  expect(
    agent
      .snapshot()
      .filter((item) => item.component === 'dialog')
      .map(({ label }) => label),
  ).toEqual(['Settings']);
  const dialog = agent.snapshot().find((item) => item.component === 'dialog')!;
  const editedPrice = await agent.act({
    steps: [
      { ref: 'Price per CU', action: 'setValue', args: [0.8] },
      { ref: dialog.ref, action: 'setOpen', args: [false] },
    ],
  });
  expect(editedPrice).toMatchObject({ ok: true });
  expect(estimates()).toHaveLength(1);
  expect(estimates()[0].value).toContain('622 EUR');
  expect(screen.getByText('720 h · 0,80 EUR/CU')).toBeTruthy();
  await user.keyboard('{Escape}');
  await waitFor(() =>
    expect(document.querySelector('ui5-dialog[open]')).toBeNull(),
  );
  expect(estimates()[0].value).toContain('622 EUR');
  await user.click(document.getElementById('export-menu-button')!);
  expect(menuItem('Reset')).toBeTruthy();
  expect(menuItem('Explain Examples')).toBeTruthy();
});
