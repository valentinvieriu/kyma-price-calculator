// @vitest-environment jsdom
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { RadioButtonDomRef } from '@ui5/webcomponents-react/RadioButton';
import type { ShellBarBrandingDomRef } from '@ui5/webcomponents-react/ShellBarBranding';
import { createAgent } from '@ui-sdk/react/agent';
import { createStore, Provider } from 'jotai';
import { afterEach, expect, test } from 'vite-plus/test';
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

test('the shell has a home link and Settings in every view', async () => {
  const store = createStore();
  const user = userEvent.setup();
  render(
    <Provider store={store}>
      <SettingsProvider>
        <Navbar />
      </SettingsProvider>
    </Provider>,
  );

  expect(
    document.querySelector<ShellBarBrandingDomRef>('ui5-shellbar-branding')
      ?.href,
  ).toBe('#');
  for (const mode of [
    'home',
    'simple',
    'advanced',
    'explain',
    'explain-examples',
  ] as const) {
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
    expect(!!screen.queryByLabelText('Settings section')).toBe(
      mode === 'simple' || mode === 'advanced',
    );
    expect(screen.queryByLabelText('Price per CU')).toBeNull();
    await user.click(screen.getByText('Close'));
  }
});

test('Settings lets a person and the agent select a saved precision', async () => {
  const user = userEvent.setup();
  const store = createStore();
  store.set(modeAtom, 'advanced');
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
