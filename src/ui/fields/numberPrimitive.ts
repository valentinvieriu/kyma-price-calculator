import {
  createChange,
  definePrimitive,
  type ChangeDetails,
  type ChangeSource,
} from '@ui-sdk/core';
import type { Range } from '../../utils/snapToStep';

interface Options extends Range {
  value: number;
  disabled: boolean;
  onValueChange: (
    value: number,
    details: ChangeDetails<'input-change'>,
  ) => void;
}

const quantity = ({ value, min, max, step, disabled }: Options) => ({
  value,
  min,
  max,
  step,
  disabled,
});

// Expose the granularity of valid quantities, independent of the UI5 button step.
export const numberInput = definePrimitive({
  name: 'number-input',
  options: {
    value: 'number',
    min: 'number',
    max: 'number',
    step: 'number',
    disabled: 'boolean',
    onValueChange: 'callback',
  },
  controlled: ['value'],
  state: quantity,
  sync: quantity,
  api: (context) => {
    const change = createChange(context);
    return {
      setValue: (value: number, source?: ChangeSource) =>
        change('value', value, { reason: 'input-change', source }),
    };
  },
  slots: (slot) => ({ root: slot({}) }),
  agent: { actions: ['setValue'], closed: true },
});
