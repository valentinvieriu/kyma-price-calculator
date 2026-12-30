// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createAgent } from '@ui-sdk/react/agent';
import type { SegmentedButtonItemDomRef } from '@ui5/webcomponents-react/SegmentedButtonItem';
import { Provider, createStore } from 'jotai';
import { afterEach, expect, test } from 'vite-plus/test';
import { allow, pageAgent } from '../../ui/agent/policy';
import {
  configSnapshotAtom,
  DEFAULT_SNAPSHOT,
} from '../../state/configSnapshot';
import { effectiveScenarioAtom } from '../../state/scenarioState';
import CostRange from './CostRange';

const agent = pageAgent(createAgent({ allow }));
afterEach(cleanup);

function autoscalingStore() {
  const store = createStore();
  store.set(configSnapshotAtom, {
    ...DEFAULT_SNAPSHOT,
    pools: [{ ...DEFAULT_SNAPSHOT.pools[0], maxNodes: 20, autoscaling: true }],
  });
  return store;
}

test('keyboard and agent inspect scenarios without editing the shared configuration', async () => {
  const store = autoscalingStore();
  const before = store.get(configSnapshotAtom);
  const user = userEvent.setup();
  render(
    <Provider store={store}>
      <CostRange />
    </Provider>,
  );
  const estimated = screen.getByText<SegmentedButtonItemDomRef>('Estimated');
  await waitFor(() => expect(estimated.selected).toBe(true));
  expect(estimated.accessibleName).toContain('EUR');
  await estimated.focus();
  await user.keyboard('{ArrowRight}');
  expect(store.get(effectiveScenarioAtom)).toBe('estimated');
  await user.keyboard('{Enter}');
  expect(store.get(effectiveScenarioAtom)).toBe('max');
  const [range] = agent.snapshot();
  expect(range).toMatchObject({
    component: 'segmented-control',
    label: 'Autoscaling scenario',
    actions: ['setValue'],
    value: 'max',
  });
  const minimum = range.items?.find(({ label }) => label.includes('Minimum'));
  expect(minimum?.value).toBe('min');
  const invalid = await agent.act({
    steps: [{ ref: range.ref, action: 'setValue', args: ['unknown'] }],
  });
  expect(invalid.ok).toBe(false);
  expect(store.get(effectiveScenarioAtom)).toBe('max');
  const result = await agent.act({
    steps: [{ ref: range.ref, action: 'setValue', args: [minimum!.value] }],
  });
  expect(result.ok).toBe(true);
  expect(store.get(effectiveScenarioAtom)).toBe('min');
  await waitFor(() =>
    expect(
      screen.getByText<SegmentedButtonItemDomRef>('Minimum').selected,
    ).toBe(true),
  );
  await user.click(estimated);
  expect(store.get(effectiveScenarioAtom)).toBe('estimated');
  expect(store.get(configSnapshotAtom)).toEqual(before);
});

test('Explain shows the figures as static text with no editable scenario', () => {
  render(
    <Provider store={autoscalingStore()}>
      <CostRange readOnly />
    </Provider>,
  );
  expect(screen.queryByLabelText('Autoscaling scenario')).toBeNull();
  expect(
    screen.getByText('Estimated').parentElement?.getAttribute('aria-current'),
  ).toBe('true');
  expect(agent.snapshot()).toEqual([]);
});
