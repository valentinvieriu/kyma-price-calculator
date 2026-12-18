// @vitest-environment jsdom
import { useState } from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createAgent } from '@ui-sdk/react/agent';
import { afterEach, expect, test, vi } from 'vite-plus/test';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@ui-sdk/react/segmented-control';
import Field from './Field';
import NumberInput from './NumberInput';
import { setLocale } from '../../utils/format';

vi.mock('@ui5/webcomponents-react', () => ({ Icon: 'ui5-icon' }));
const agent = createAgent();

afterEach(() => {
  cleanup();
  setLocale('de-DE');
});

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
  const user = userEvent.setup();
  render(<Editor />);
  const input = screen.getByLabelText<HTMLInputElement>('Storage');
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
  expect(input.id).toBe('test-input');
  await user.clear(input);
  await user.type(input, '33');
  expect(screen.getByTestId('committed').textContent).toBe('0');
  await user.tab();
  expect(screen.getByTestId('committed').textContent).toBe('33');
  expect(input.value).toBe('33');
  await user.click(screen.getByRole('button', { name: 'Increase' }));
  expect(screen.getByTestId('committed').textContent).toBe('65');
  expect(input.value).toBe('65');
  await user.click(input);
  await user.keyboard('{ArrowDown}');
  expect(input.value).toBe('33');
  const result = await agent.act({
    steps: [{ ref: 'Storage', action: 'setValue', args: [34] }],
  });
  expect(result).toMatchObject({ ok: true });
  expect(input.value).toBe('34');
  expect(screen.getByTestId('committed').textContent).toBe('34');
  await user.clear(input);
  await user.tab();
  expect(input.value).toBe('0');
  expect(screen.getByTestId('committed').textContent).toBe('0');
  await user.click(input);
  await user.keyboard('{ArrowUp}');
  expect(input.value).toBe('32');
});

test.each([
  ['de-DE', '0.85', '0,85'],
  ['en-US', '0,85', '0.85'],
])(
  'accepts either decimal separator with %s',
  async (locale, typed, formatted) => {
    setLocale(locale);
    const user = userEvent.setup();
    render(<Editor rate />);
    const input = screen.getByLabelText<HTMLInputElement>('Conversion Rate');
    await user.clear(input);
    await user.type(input, typed + '{Enter}');
    expect(input.value).toBe(formatted);
    expect(screen.getByTestId('committed').textContent).toBe('0.85');
    await user.clear(input);
    await user.type(input, '99');
    await user.tab();
    expect(screen.getByTestId('committed').textContent).toBe('1.2');
  },
);

test('an external update replaces an unfinished edit without losing the input', async () => {
  const user = userEvent.setup();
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
  const input = screen.getByLabelText<HTMLInputElement>('Running Hours');
  await user.clear(input);
  await user.type(input, '3');
  view.rerender(field(168));
  expect(document.activeElement).toBe(input);
  expect(input.value).toBe('168');
  await user.tab();
  expect(setValue).not.toHaveBeenCalled();
});

test('a compound field label focuses the number and leaves presets separately named', async () => {
  const user = userEvent.setup();
  render(
    <Field label="Running Hours" htmlFor="hours">
      <SegmentedControl aria-label="Running time presets" defaultValue="24">
        <SegmentedControlItem value="24">1 Day</SegmentedControlItem>
      </SegmentedControl>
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
  const input = document.getElementById('hours');
  await user.click(screen.getByText('Running Hours'));
  expect(agent.snapshot()).toContainEqual(
    expect.objectContaining({
      label: 'Running Hours',
      component: 'number-input',
      value: 24,
    }),
  );
  expect(document.activeElement).toBe(input);
  expect(
    screen.getByRole('radiogroup', { name: 'Running time presets' }),
  ).toBeDefined();
});
