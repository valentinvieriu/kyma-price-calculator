// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { SelectDomRef } from '@ui5/webcomponents-react/Select';
import { createAgent } from '@ui-sdk/react/agent';
import type { SegmentedButtonItemDomRef } from '@ui5/webcomponents-react/SegmentedButtonItem';
import { createStore, Provider } from 'jotai';
import { afterEach, expect, test, vi } from 'vite-plus/test';
import { timeConsumptionState } from '../../state/additionalConfig/timeConsumptionState';
import { modeAtom } from '../../state/modeState';
import Navbar from './Navbar';

vi.mock('@ui5/webcomponents-react', () => ({
  ShellBar: 'ui5-shellbar',
  ShellBarBranding: 'ui5-shellbar-branding',
  ShellBarSpacer: 'ui5-shellbar-spacer',
}));

const agent = createAgent();

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

test.each([false, true])(
  'Calculator mode keeps the estimate when phone is %s',
  async (phone) => {
    const matchMedia = window.matchMedia;
    vi.spyOn(window, 'matchMedia').mockImplementation((query) =>
      Object.assign(matchMedia(query), {
        matches: phone && query === '(max-width: 600px)',
      }),
    );
    const store = createStore();
    store.set(timeConsumptionState, 168);
    const user = userEvent.setup();
    render(
      <Provider store={store}>
        <Navbar />
      </Provider>,
    );

    const control = screen.getByLabelText('Calculator mode');
    expect(control.closest('[slot="content"]')?.parentElement?.localName).toBe(
      'ui5-shellbar',
    );
    const current = agent.snapshot().filter((entry) => !entry.offPage);
    expect(current).toHaveLength(1);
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

    if (phone) {
      await (control as SelectDomRef).focus();
      await user.keyboard('{ArrowUp}');
    } else {
      await screen.getByText<SegmentedButtonItemDomRef>('Advanced').focus();
      await user.keyboard('{ArrowLeft}{Enter}');
    }
    expect(store.get(modeAtom)).toBe('simple');
    expect(store.get(timeConsumptionState)).toBe(168);

    for (const mode of ['explain', 'explain-examples'] as const) {
      act(() => store.set(modeAtom, mode));
      expect(screen.queryByLabelText('Calculator mode')).toBeNull();
      expect(agent.snapshot().filter((item) => !item.offPage)).toHaveLength(0);
    }
  },
);
