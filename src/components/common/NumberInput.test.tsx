// @vitest-environment jsdom
import { useState } from 'react';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { setLanguage } from '@ui5/webcomponents-base/dist/config/Language.js';
import type { InputDomRef } from '@ui5/webcomponents-react/Input';
import type { LabelDomRef } from '@ui5/webcomponents-react/Label';
import type { StepInputDomRef } from '@ui5/webcomponents-react/StepInput';
import { createAgent } from '@ui-sdk/react/agent';
import { afterEach, expect, test, vi } from 'vite-plus/test';
import SegmentedChoice from '../../ui/fields/SegmentedChoice';
import Field from './Field';
import NumberInput from './NumberInput';

const agent = createAgent();

afterEach(cleanup);

async function editor(label: string) {
  const host = screen.getByLabelText<StepInputDomRef>(label);
  const input = await waitFor(() => {
    const control = host.getFocusDomRef() as InputDomRef;
    const native = control.getFocusDomRef();
    expect(native).toBeInstanceOf(HTMLInputElement);
    return native as HTMLInputElement;
  });
  return { host, input };
}

function type(input: HTMLInputElement, value: string) {
  input.focus();
  fireEvent.input(input, { target: { value }, composed: true });
}

function pressKey(input: HTMLInputElement, key: string) {
  fireEvent.keyDown(input, { key, composed: true });
}

function Editor({ rate = false }: { rate?: boolean }) {
  const [value, setValue] = useState(rate ? 1 : 0);
  return (
    <Field label={rate ? 'Conversion Rate' : 'Storage'} htmlFor="test-input">
      <NumberInput
        id="test-input"
        value={value}
        setValue={setValue}
        min={rate ? 0.01 : 0}
        max={rate ? 1.2 : 128}
        step={rate ? 0.01 : 32}
        snapStep={rate ? 0.01 : 1}
        decimals={rate ? 2 : 0}
      />
      <span data-testid="committed">{value}</span>
    </Field>
  );
}

test('storage keeps single GiB requests and steps in full blocks', async () => {
  render(<Editor />);
  const { host, input } = await editor('Storage');
  expect(agent.snapshot()).toContainEqual(
    expect.objectContaining({
      label: 'Storage',
      component: 'number-input',
      actions: expect.arrayContaining(['setValue']),
      min: 0,
      max: 128,
      step: 1,
    }),
  );
  expect(host.id).toBe('test-input');
  expect(host.step).toBe(32);
  type(input, '33');
  expect(screen.getByTestId('committed').textContent).toBe('0');
  input.blur();
  await waitFor(() => expect(host.value).toBe(33));
  expect(screen.getByTestId('committed').textContent).toBe('33');
  input.focus();
  pressKey(input, 'ArrowUp');
  await waitFor(() => expect(input.value).toBe('65'));
  pressKey(input, 'Enter');
  await waitFor(() =>
    expect(screen.getByTestId('committed').textContent).toBe('65'),
  );
  const result = await agent.act({
    steps: [{ ref: 'Storage', action: 'setValue', args: [34] }],
  });
  expect(result).toMatchObject({ ok: true });
  const updated = await editor('Storage');
  expect(updated.input.value).toBe('34');
  expect(screen.getByTestId('committed').textContent).toBe('34');
  type(updated.input, '');
  updated.input.blur();
  await waitFor(() => expect(updated.input.value).toBe('0'));
  expect(screen.getByTestId('committed').textContent).toBe('0');
});

test.each([
  ['de-DE', '0.85', '0,85'],
  ['en-US', '0,85', '0.85'],
])(
  'accepts either decimal separator with %s',
  async (locale, typed, formatted) => {
    await setLanguage(locale);
    render(<Editor rate />);
    const { input } = await editor('Conversion Rate');
    type(input, typed);
    pressKey(input, 'Enter');
    await waitFor(() => expect(input.value).toBe(formatted));
    expect(screen.getByTestId('committed').textContent).toBe('0.85');
    type(input, '99');
    input.blur();
    await waitFor(() =>
      expect(screen.getByTestId('committed').textContent).toBe('1.2'),
    );
    const corrected = await editor('Conversion Rate');
    expect(corrected.input.value).toBe(locale === 'de-DE' ? '1,20' : '1.20');
  },
);

test('an external update replaces an unfinished edit', async () => {
  const setValue = vi.fn<(value: number) => void>();
  const field = (value: number) => (
    <NumberInput
      id="hours"
      accessibleName="Running Hours"
      value={value}
      setValue={setValue}
      min={1}
      max={744}
      step={1}
    />
  );
  const view = render(field(720));
  const { input } = await editor('Running Hours');
  type(input, '3');
  view.rerender(field(168));
  const updated = await editor('Running Hours');
  expect(updated.input.value).toBe('168');
  await waitFor(() => expect(document.activeElement).toBe(updated.host));
  updated.input.blur();
  expect(setValue).not.toHaveBeenCalled();
});

test('a compound field label focuses the number and leaves presets separately named', async () => {
  const user = userEvent.setup();
  render(
    <Field label="Running Hours" htmlFor="hours">
      <SegmentedChoice
        accessibleName="Running time presets"
        options={[{ value: '24', label: '1 Day' }]}
        value="24"
        onChange={() => {}}
      />
      <NumberInput
        id="hours"
        value={24}
        setValue={() => {}}
        min={1}
        max={744}
        step={1}
      />
    </Field>,
  );
  const { host } = await editor('Running Hours');
  const label = screen.getByText<LabelDomRef>('Running Hours');
  await user.click(label.getDomRef()!);
  expect(agent.snapshot()).toContainEqual(
    expect.objectContaining({
      label: 'Running Hours',
      component: 'number-input',
      value: 24,
    }),
  );
  await waitFor(() => expect(document.activeElement).toBe(host));
  expect(screen.getByLabelText('Running time presets')).toBeDefined();
});
