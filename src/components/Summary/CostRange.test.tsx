// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createAgent } from '@ui-sdk/react/agent';
import { Provider, createStore } from 'jotai';
import { afterEach, expect, test } from 'vite-plus/test';
import { allow, pageAgent } from '../../ui/agent/policy';
import { configSnapshotAtom } from '../../state/configSnapshot';
import { effectiveScenarioAtom } from '../../state/scenarioState';
import CostRange from './CostRange';

const agent = pageAgent(createAgent({ allow }));
afterEach(cleanup);

test('keyboard and agent inspect scenarios without editing the shared configuration', async () => {
  const store = createStore();
  const before = store.get(configSnapshotAtom);
  const user = userEvent.setup();
  render(
    <Provider store={store}>
      <CostRange />
    </Provider>,
  );
  screen.getByRole('radio', { checked: true }).focus();
  await user.keyboard('{ArrowRight}');
  expect(store.get(effectiveScenarioAtom)).toBe('max');
  const [range] = agent.snapshot();
  expect(range).toMatchObject({
    label: 'Autoscaling scenario',
    actions: ['setValue'],
    value: 'max',
  });
  const minimum = range.items?.find(({ label }) => label.includes('Minimum'));
  expect(minimum?.value).toBe('min');
  const result = await agent.act({
    steps: [{ ref: range.ref, action: 'setValue', args: [minimum!.value] }],
  });
  expect(result.ok).toBe(true);
  expect(store.get(effectiveScenarioAtom)).toBe('min');
  expect(store.get(configSnapshotAtom)).toEqual(before);
});

test('Explain shows the figures as static text with no editable scenario', () => {
  render(<CostRange readOnly />);
  expect(screen.queryByRole('radio')).toBeNull();
  expect(
    screen.getByText('Estimated').parentElement?.getAttribute('aria-current'),
  ).toBe('true');
  expect(agent.snapshot()).toEqual([]);
});
