// @vitest-environment jsdom
import { createAgent } from '@ui-sdk/react/agent';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import type { SelectDomRef } from '@ui5/webcomponents-react/Select';
import type { ListItemStandardDomRef } from '@ui5/webcomponents-react/ListItemStandard';
import { afterEach, expect, test, vi } from 'vite-plus/test';
import { allow, pageAgent } from '../../ui/agent/policy';
import SettingsDialog from './SettingsDialog';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

test.each([false, true])(
  'Settings navigates between sections when phone is %s',
  async (phone) => {
    const matchMedia = window.matchMedia;
    vi.spyOn(window, 'matchMedia').mockImplementation((query) =>
      Object.assign(matchMedia(query), {
        matches: phone && query === '(max-width: 600px)',
      }),
    );
    const tools = pageAgent(createAgent({ allow }));
    const dialog = (open: boolean) => (
      <SettingsDialog
        open={open}
        onClose={vi.fn()}
        items={[
          {
            value: 'first',
            label: 'First',
            icon: 'display',
            description: 'First section',
            content: <p>First panel</p>,
          },
          {
            value: 'second',
            label: 'Second',
            icon: 'settings',
            description: 'Second section',
            content: <p>Second panel</p>,
          },
        ]}
      />
    );
    const { rerender } = render(dialog(true));
    const navigation = screen.getByLabelText('Settings section');
    const section = tools
      .snapshot()
      .find((item) => item.label === 'Settings section')!;
    expect(section.component).toBe(phone ? 'select' : 'listbox');
    expect(section.value).toBe('first');
    expect(screen.queryByText('Second panel')).toBeNull();
    const choose = (value: string) =>
      tools.act({
        steps: [{ ref: section.ref, action: 'setValue', args: [value] }],
      });
    expect((await choose('missing')).ok).toBe(false);
    expect((await choose('second')).ok).toBe(true);
    await screen.findByText('Second panel');
    expect(screen.queryByText('First panel')).toBeNull();
    await waitFor(() => {
      const selected = phone
        ? (navigation as SelectDomRef).selectedOption?.value
        : navigation.querySelector<HTMLElement>('ui5-li[selected]')?.dataset
            .value;
      expect(selected).toBe('second');
    });
    if (phone) {
      const select = navigation as SelectDomRef;
      fireEvent.keyDown((await select.getFocusDomRefAsync())!, {
        key: 'ArrowUp',
      });
    } else {
      const first = navigation.querySelector<ListItemStandardDomRef>(
        '[data-value="first"]',
      )!;
      await first.focus();
      fireEvent.keyDown(first.getFocusDomRef()!, { key: 'Enter' });
    }
    await screen.findByText('First panel');
    expect((await choose('second')).ok).toBe(true);
    rerender(dialog(false));
    rerender(dialog(true));
    expect(screen.getByText('First panel')).toBeDefined();
  },
);
