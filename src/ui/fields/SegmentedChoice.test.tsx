// @vitest-environment jsdom
import { useState } from 'react';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createAgent } from '@ui-sdk/react/agent';
import { afterEach, expect, test, vi } from 'vite-plus/test';
import type { SegmentedButtonDomRef } from '@ui5/webcomponents-react/SegmentedButton';
import type { SegmentedButtonItemDomRef } from '@ui5/webcomponents-react/SegmentedButtonItem';
import { allow, pageAgent } from '../agent/policy';
import SegmentedChoice from './SegmentedChoice';

const agent = pageAgent(createAgent({ allow }));
afterEach(cleanup);

function Editor() {
  const [value, setValue] = useState<string | null>(null);
  return (
    <SegmentedChoice
      accessibleName="Duration"
      options={[
        { value: '24', label: 'Day' },
        { value: '168', label: 'Week', disabled: true },
        { value: '720', label: 'Month' },
      ]}
      value={value}
      onChange={setValue}
    />
  );
}

test('one visible UI5 group shares its enabled choices and selection with the SDK', async ({
  onTestFinished,
}) => {
  vi.stubGlobal('__UI_SDK_STRICT__', true);
  onTestFinished(() => {
    vi.unstubAllGlobals();
  });
  const sources: string[] = [];
  onTestFinished(agent.subscribe(({ source }) => sources.push(source)));
  const user = userEvent.setup();
  render(<Editor />);
  const group = screen.getByLabelText<SegmentedButtonDomRef>('Duration');
  const day = screen.getByText<SegmentedButtonItemDomRef>('Day');
  const month = screen.getByText('Month');
  await waitFor(() => expect(group.selectedItems).toHaveLength(0));
  await user.click(month);
  await waitFor(() => expect(group.selectedItems).toEqual([month]));
  expect(agent.snapshot()).toMatchObject([
    {
      label: 'Duration',
      component: 'segmented-control',
      items: [
        { value: '24', label: 'Day' },
        { value: '720', label: 'Month' },
      ],
      value: '720',
      actions: ['setValue'],
    },
  ]);
  const [{ ref }] = agent.snapshot();
  const select = (value: string) =>
    agent.act({ steps: [{ ref, action: 'setValue', args: [value] }] });
  for (const value of ['168', 'unknown']) {
    expect((await select(value)).ok).toBe(false);
    expect(group.selectedItems).toEqual([month]);
  }
  expect((await select('24')).ok).toBe(true);
  await waitFor(() => expect(group.selectedItems).toEqual([day]));
  expect(agent.snapshot()[0].value).toBe('24');
  await day.focus();
  await user.keyboard('{ArrowRight}{Escape}');
  expect(document.activeElement).toBe(month);
  expect(group.selectedItems).toEqual([day]);
  await user.keyboard('{Enter}');
  expect(agent.snapshot()[0].value).toBe('720');
  expect(sources).toEqual(['mouse', 'agent', 'keyboard']);
});
