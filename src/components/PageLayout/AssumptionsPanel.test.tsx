// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react';
import { createAgent } from '@ui-sdk/react/agent';
import { createStore, Provider } from 'jotai';
import { useState } from 'react';
import { afterEach, expect, test, vi } from 'vite-plus/test';
import { modeAtom } from '../../state/modeState';
import AssumptionsPanel from './AssumptionsPanel';

vi.mock('@ui5/webcomponents-react', () => ({
  Icon: 'ui5-icon',
  Title: 'ui5-title',
}));

const agent = createAgent();

afterEach(cleanup);

function Panel() {
  const [open, setOpen] = useState(false);
  return <AssumptionsPanel open={open} onOpenChange={setOpen} />;
}

test('assumption jumps focus the matching field only in Advanced', async () => {
  const store = createStore();
  store.set(modeAtom, 'advanced');
  render(
    <Provider store={store}>
      <input id="hours-input" aria-label="Running Hours" />
      <input id="conversion-rate-input" aria-label="Conversion Rate" />
      <Panel />
    </Provider>,
  );
  const result = await agent.act({
    steps: [
      { ref: 'Assumptions and Notes', action: 'setOpen', args: [true] },
      { ref: 'Go to Running Hours', action: 'press' },
    ],
  });
  expect(result).toMatchObject({ ok: true });
  expect(document.activeElement).toBe(screen.getByLabelText('Running Hours'));
  await agent.act({
    steps: [{ ref: 'Go to Conversion Rate', action: 'press' }],
  });
  expect(document.activeElement).toBe(screen.getByLabelText('Conversion Rate'));
  act(() => store.set(modeAtom, 'explain'));
  expect(screen.queryByRole('button', { name: /Go to/ })).toBeNull();
});
