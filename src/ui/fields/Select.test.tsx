// @vitest-environment jsdom
import '@ui5/webcomponents-icons/dist/hint.js';
import type { ButtonDomRef } from '@ui5/webcomponents-react/Button';
import type { SelectDomRef } from '@ui5/webcomponents-react/Select';
import { useState } from 'react';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createAgent } from '@ui-sdk/react/agent';
import { afterEach, expect, test } from 'vite-plus/test';
import Field from '../../components/common/Field';
import Select from './Select';

const agent = createAgent();

afterEach(cleanup);

function Editor() {
  const [value, setValue] = useState('steady');
  return (
    <Field
      label="Estimated Load"
      htmlFor="load"
      hint="A share of the month"
      note="Usage"
    >
      <Select
        id="load"
        accessibleName="Primary pool estimated load"
        value={value}
        options={[
          { value: 'steady', label: 'Steady', additionalText: '0 %' },
          { value: 'offline', label: 'Offline', disabled: true },
          { value: 'peaks', label: 'Daily peaks', additionalText: '25 %' },
        ]}
        onChange={setValue}
      />
    </Field>
  );
}

test('select shares its enabled options with the keyboard and agent', async () => {
  const user = userEvent.setup();
  render(<Editor />);
  const control = screen.getByLabelText<SelectDomRef>(
    'Primary pool estimated load',
  );
  const trigger = await control.getFocusDomRefAsync();
  expect(control.id).toBe('load');
  const choices = await agent.query({ within: 'Primary pool estimated load' });

  if ('error' in choices) throw Error(choices.error);
  const [{ ref, items }] = choices;
  const peaks = items?.find(({ label }) => label === 'Daily peaks');
  expect(peaks).toBeDefined();
  expect(items?.map((item) => item.value)).toEqual(['steady', 'peaks']);
  const setValue = (value: string) =>
    agent.act({
      steps: [{ ref, action: 'setValue', args: [value] }],
    });
  expect((await setValue('offline')).ok).toBe(false);
  expect((await setValue(peaks!.value)).ok).toBe(true);
  await waitFor(() => expect(control.selectedOption?.value).toBe('peaks'));
  const setOpen = (next: boolean) =>
    agent.act({
      steps: [{ ref, action: 'setOpen', args: [next] }],
    });
  expect(await setOpen(true)).toMatchObject({ ok: true });
  await waitFor(() =>
    expect(trigger?.getAttribute('aria-expanded')).toBe('true'),
  );
  expect(agent.snapshot().find((item) => item.ref === ref)?.open).toBe(true);
  expect(await setOpen(false)).toMatchObject({ ok: true });
  await waitFor(() =>
    expect(trigger?.getAttribute('aria-expanded')).toBe('false'),
  );
  await control.focus();
  await user.keyboard('{ArrowUp}');
  await waitFor(() => expect(control.selectedOption?.value).toBe('steady'));
  const hint = screen.getByLabelText<ButtonDomRef>('About Estimated Load');
  await user.click(hint);
  await waitFor(() =>
    expect(hint.getFocusDomRef()?.getAttribute('aria-expanded')).toBe('true'),
  );
  expect(control.getAttribute('aria-describedby')).toContain(
    hint.getAttribute('aria-controls'),
  );
  expect(
    document.getElementById(hint.getAttribute('aria-controls')!)?.textContent,
  ).toBe('A share of the month');
});
