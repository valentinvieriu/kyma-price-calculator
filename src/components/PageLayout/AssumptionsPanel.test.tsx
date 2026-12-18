// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react';
import { createAgent } from '@ui-sdk/react/agent';
import { createStore, Provider } from 'jotai';
import { useState } from 'react';
import { afterEach, expect, test, vi } from 'vite-plus/test';
import { modeAtom } from '../../state/modeState';
import { SettingsProvider } from '../Settings/SettingsDialog';
import AssumptionsPanel from './AssumptionsPanel';

vi.mock('@ui5/webcomponents-react', () => ({
  Icon: 'ui5-icon',
  Title: 'ui5-title',
  ObjectStatus: 'ui5-object-status',
}));

const agent = createAgent();

afterEach(cleanup);

function Panel() {
  const [open, setOpen] = useState(false);
  return <AssumptionsPanel open={open} onOpenChange={setOpen} />;
}

test('the notes open Pricing in Advanced and stay read-only in Explain', async () => {
  const store = createStore();
  store.set(modeAtom, 'advanced');
  render(
    <Provider store={store}>
      <SettingsProvider>
        <Panel />
      </SettingsProvider>
    </Provider>,
  );
  const result = await agent.act({
    steps: [
      { ref: 'Assumptions and Notes', action: 'setOpen', args: [true] },
      { ref: 'Pricing Settings', action: 'activate' },
    ],
  });
  expect(result).toMatchObject({ ok: true });
  expect(screen.getByLabelText('Running Hours')).toBeTruthy();
  expect(screen.getByLabelText('Price per CU')).toBeTruthy();
  await agent.act({
    steps: [{ ref: 'Settings', action: 'setOpen', args: [false] }],
  });
  act(() => store.set(modeAtom, 'explain'));
  expect(screen.queryByLabelText('Pricing Settings')).toBeNull();
});
