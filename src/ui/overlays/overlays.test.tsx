// @vitest-environment jsdom
import { StrictMode, useState } from 'react';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createAgent } from '@ui-sdk/react/agent';
import type { ButtonDomRef } from '@ui5/webcomponents-react/Button';
import type { MenuItemDomRef } from '@ui5/webcomponents-react/MenuItem';
import { afterEach, expect, test, vi } from 'vite-plus/test';
import Button from '../actions/Button';
import CopyLinkButton from '../../components/PageLayout/CopyLinkButton';
import CopyCuButton from '../../components/Summary/CopyCuButton';
import Disclosure from '../../components/common/Disclosure';
import HelpLink from '../../components/common/HelpLink';
import Snackbar from '../../components/common/Snackbar';
import Dialog from './Dialog';
import Menu from './Menu';

const agent = createAgent();

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function Breakdown() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>View Breakdown</Button>
      <Dialog
        open={open}
        headerText="Cost Breakdown"
        initialFocus="close"
        onClose={() => setOpen(false)}
      >
        <Disclosure title="How This Is Calculated">Running hours</Disclosure>
      </Dialog>
    </>
  );
}

test('the keyboard and agent share the UI5 dialog and disclosure', async () => {
  const user = userEvent.setup();
  render(<Breakdown />);
  const opened = vi.fn<() => void>();
  const modal = document.querySelector('ui5-dialog')!;
  modal.addEventListener('ui5-open', opened);
  const opener = screen.getByLabelText<ButtonDomRef>('View Breakdown');
  await opener.focus();
  expect(
    agent
      .snapshot()
      .filter((item) => !item.offPage)
      .map((item) => item.label),
  ).toEqual(['View Breakdown']);
  await user.keyboard('{Enter}');
  await waitFor(() => expect(opened).toHaveBeenCalledOnce());
  const close = await screen.findByLabelText<ButtonDomRef>('Close');
  // jsdom has no browser top layer to move focus into the popup.
  expect(modal.getAttribute('initial-focus')).toBe(close.id);
  await close.focus();
  const result = await agent.act({
    steps: [{ ref: 'How This Is Calculated', action: 'setOpen', args: [true] }],
  });
  expect(result).toMatchObject({ ok: true });
  expect(screen.getByText('Running hours')).toBeTruthy();
  await user.keyboard('{Escape}');
  await waitFor(() =>
    expect(screen.queryByLabelText('Cost Breakdown')).toBeNull(),
  );
  await waitFor(() => expect(document.activeElement).toBe(opener));
  const open = await agent.act({
    steps: [{ ref: 'View Breakdown', action: 'activate' }],
  });
  expect(open).toMatchObject({ ok: true });
  await waitFor(() => expect(opened).toHaveBeenCalledTimes(2));
  const dialog = agent
    .snapshot()
    .find((item) => item.component === 'dialog' && item.open);
  expect(dialog?.label).toBe('Cost Breakdown');
  const dismissed = await agent.act({
    steps: [{ ref: dialog!.ref, action: 'setOpen', args: [false] }],
  });
  expect(dismissed).toMatchObject({ ok: true });
  await waitFor(() =>
    expect(screen.queryByLabelText('Cost Breakdown')).toBeNull(),
  );
});

test('manual menu opens with Enter and closes after an item is selected', async () => {
  const user = userEvent.setup();
  const exportFile = vi.fn<() => void>();
  render(
    <Menu
      label="Share"
      manual
      items={[{ label: 'CSV', onSelect: exportFile }]}
    />,
  );
  const trigger = screen.getByText<ButtonDomRef>('Share');
  const opened = vi.fn<() => void>();
  const closed = vi.fn<() => void>();
  const menu = document.querySelector('ui5-menu')!;
  menu.addEventListener('ui5-open', opened);
  menu.addEventListener('ui5-close', closed);
  await trigger.focus();
  await user.keyboard('{Enter}');
  await waitFor(() => expect(opened).toHaveBeenCalledOnce());
  expect(agent.snapshot().filter((item) => !item.offPage)).toEqual([]);
  const item = menu.querySelector<MenuItemDomRef>('ui5-menu-item[text="CSV"]')!;
  await user.click(item.getFocusDomRef()!);
  expect(exportFile).toHaveBeenCalledOnce();
  await waitFor(() => expect(closed).toHaveBeenCalledOnce());
  await waitFor(() => expect(document.activeElement).toBe(trigger));
});

test('a clipboard refusal offers a manual fallback and copy uses whole CU', async () => {
  const user = userEvent.setup();
  const write = vi
    .spyOn(navigator.clipboard, 'writeText')
    .mockRejectedValueOnce(new Error('Denied'));
  render(
    <>
      <HelpLink docKey="metering">How CU are calculated</HelpLink>
      <CopyLinkButton />
      <CopyCuButton cu={12.01} />
    </>,
  );
  expect(screen.getByText('How CU are calculated').getAttribute('target')).toBe(
    '_blank',
  );
  await user.click(screen.getByLabelText('Copy Link'));
  expect(
    await screen.findByText(
      'Copy the link from the address bar to share this page',
    ),
  ).toBeTruthy();
  await user.click(screen.getByLabelText('Copy Capacity Units'));
  expect(write).toHaveBeenLastCalledWith('13');
  expect(agent.snapshot().filter((item) => !item.offPage)).toEqual([]);
});

test('Undo uses the latest snapshot once and dismisses', async () => {
  const user = userEvent.setup();
  const undo = vi.fn<(snapshot: string) => void>();
  const onClose = vi.fn<() => void>();
  const notice = (snapshot: string) => (
    <StrictMode>
      <Snackbar
        message="Configuration reset"
        actionText="Undo"
        onAction={() => undo(snapshot)}
        onClose={onClose}
      />
    </StrictMode>
  );
  const view = render(notice('before'));
  view.rerender(notice('current'));
  await user.click(screen.getByText('Undo'));
  expect(undo).toHaveBeenCalledExactlyOnceWith('current');
  expect(onClose).toHaveBeenCalledOnce();
});
