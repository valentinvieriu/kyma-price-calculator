// @vitest-environment jsdom
import { useState } from 'react';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createAgent } from '@ui-sdk/react/agent';
import { afterEach, expect, test, vi } from 'vite-plus/test';
import Field from '../../components/common/Field';
import Select from './Select';

vi.mock('@ui5/webcomponents-react', () => ({ Icon: 'ui5-icon' }));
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
  const control = screen.getByRole('combobox', {
    name: 'Primary pool estimated load',
  });
  expect(control.id).toBe('load');
  const choices = await agent.query({ within: 'Primary pool estimated load' });

  if ('error' in choices) throw Error(choices.error);
  const [{ ref, items }] = choices;
  const peaks = items?.find(({ label }) => label === 'Daily peaks');
  expect(peaks).toBeDefined();
  const result = await agent.act({
    steps: [{ ref, action: 'setValue', args: [peaks!.value] }],
  });
  expect(result).toMatchObject({ ok: true });
  expect(control.textContent).toContain('Daily peaks');
  await user.click(control);
  const waitForOpen = () =>
    waitFor(() => {
      expect(document.activeElement?.getAttribute('role')).toBe('option');
    });
  await waitForOpen();
  await user.keyboard('{Escape}');
  await waitFor(() => expect(document.activeElement).toBe(control));
  await user.click(control);
  await waitForOpen();
  await user.keyboard('{ArrowUp}{Enter}');
  expect(control.textContent).toContain('Steady');
  const hint = screen.getByRole('button', { name: 'About Estimated Load' });
  await user.click(hint);
  expect(hint.getAttribute('aria-expanded')).toBe('true');
  expect(control.getAttribute('aria-describedby')).toContain(
    hint.getAttribute('aria-controls'),
  );
  expect(
    document.getElementById(hint.getAttribute('aria-controls')!)?.textContent,
  ).toBe('A share of the month');
});
