// @vitest-environment jsdom
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { SelectDomRef } from '@ui5/webcomponents-react/Select';
import type { RadioButtonDomRef } from '@ui5/webcomponents-react/RadioButton';
import { createAgent } from '@ui-sdk/react/agent';
import { createStore, Provider } from 'jotai';
import { afterEach, expect, test } from 'vite-plus/test';
import { timeConsumptionState } from '../../state/additionalConfig/timeConsumptionState';
import { costPrecisionAtom } from '../../state/displaySettings';
import { allow, pageAgent } from '../../ui/agent/policy';
import { modeAtom } from '../../state/modeState';
import { SettingsProvider } from '../Settings/SettingsDialog';
import Navbar from './Navbar';

const agent = createAgent();

afterEach(() => {
  cleanup();
  localStorage.clear();
});

test('Calculator mode keeps the estimate across dropdown and agent changes', async () => {
  const store = createStore();
  store.set(timeConsumptionState, 168);
  const user = userEvent.setup();
  render(
    <Provider store={store}>
      <SettingsProvider>
        <Navbar />
      </SettingsProvider>
    </Provider>,
  );

  const control = screen.getByLabelText<SelectDomRef>('Calculator mode');
  expect(control.closest('[slot="content"]')?.parentElement?.localName).toBe(
    'ui5-shellbar',
  );
  const current = agent.snapshot().filter((entry) => !entry.offPage);
  expect(current.map(({ label }) => label)).toEqual([
    'Calculator mode',
    'Settings',
  ]);
  const [entry] = current;
  expect(entry.label).toBe('Calculator mode');
  expect(entry.items).toEqual([
    { value: 'simple', label: 'Guided' },
    { value: 'advanced', label: 'Advanced' },
  ]);
  const result = await agent.act({
    steps: [
      { ref: entry.ref, action: 'setValue', args: [entry.items![1].value] },
    ],
  });
  expect(result).toMatchObject({ ok: true });
  expect(store.get(modeAtom)).toBe('advanced');

  await control.focus();
  await user.keyboard('{ArrowUp}');
  expect(store.get(modeAtom)).toBe('simple');
  expect(store.get(timeConsumptionState)).toBe(168);

  for (const mode of ['explain', 'explain-examples'] as const) {
    act(() => store.set(modeAtom, mode));
    expect(screen.queryByLabelText('Calculator mode')).toBeNull();
    expect(
      agent
        .snapshot()
        .filter((item) => !item.offPage)
        .map(({ label }) => label),
    ).toEqual(['Settings']);
    await user.click(screen.getByLabelText('Settings'));
    expect(screen.getByLabelText('Estimate precision')).toBeTruthy();
    expect(screen.queryByLabelText('Settings section')).toBeNull();
    expect(screen.queryByLabelText('Price per CU')).toBeNull();
    await user.click(screen.getByText('Close'));
  }
});

test('Settings lets a person and the agent select a saved precision', async () => {
  const user = userEvent.setup();
  const store = createStore();
  const tools = pageAgent(createAgent({ allow }));
  render(
    <Provider store={store}>
      <SettingsProvider>
        <Navbar />
      </SettingsProvider>
    </Provider>,
  );

  await user.click(screen.getByLabelText('Settings'));
  expect(screen.getByLabelText('Settings section')).toBeTruthy();
  const group = await screen.findByLabelText('Estimate precision');
  const selected = group.querySelector<RadioButtonDomRef>(
    'ui5-radio-button[checked]',
  )!;
  expect(selected.value).toBe('1');
  await user.click(screen.getByText('Nearest 5 EUR'));
  await waitFor(() => expect(store.get(costPrecisionAtom)).toBe('5'));
  expect(tools.snapshot().map(({ label }) => label)).toEqual([
    'Settings',
    'Settings section',
    'Estimate precision',
  ]);
  const select = (value: string) =>
    tools.act({
      steps: [{ ref: 'Estimate precision', action: 'setValue', args: [value] }],
    });
  expect((await select('invalid')).ok).toBe(false);
  expect(store.get(costPrecisionAtom)).toBe('5');
  expect((await select('full')).ok).toBe(true);
  expect(createStore().get(costPrecisionAtom)).toBe('full');
  const closed = await tools.act({
    steps: [{ ref: 'Settings', action: 'setOpen', args: [false] }],
  });
  expect(closed.ok).toBe(true);
  expect(screen.queryByText('Full precision')).toBeNull();
});
