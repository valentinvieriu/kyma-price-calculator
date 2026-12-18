import { useState } from 'react';
import {
  NumberInput as NumberRoot,
  NumberInputGroup,
  NumberInputControl,
  NumberInputIncrement,
  NumberInputDecrement,
} from '@ui-sdk/react/number-input';
import { decimalSeparator, getLocale } from '../../utils/format';
import snapToStep from '../../utils/snapToStep';
import '../../ui/fields/fields.css';
import './NumberInput.css';

interface Props {
  id: string;
  value: number;
  setValue: (value: number) => void;
  min: number;
  max?: number;
  disabled?: boolean;
  // Increment of the +/− buttons.
  step: number;
  // Granularity of typed values; defaults to `step`. Storage uses 1 GiB so
  // users can enter what they actually need and see how it is billed.
  snapStep?: number;
  decimals?: number;
  unit?: string;
  accessibleName?: string;
}

export default function NumberInput({
  id,
  value,
  setValue,
  min,
  max = Number.MAX_SAFE_INTEGER,
  disabled,
  step,
  snapStep = step,
  decimals = 0,
  unit,
  accessibleName,
}: Props) {
  // Editing a minimum can also raise the maximum. Only commit the finished
  // number to the estimate, and drop drafts on external changes.
  const [draft, setDraft] = useState<{
    from: number;
    current: number | null;
  } | null>(null);
  if (draft && draft.from !== value) setDraft(null);
  const current = draft ? draft.current : value;
  const subject = accessibleName ? ` ${accessibleName}` : '';

  const commit = (next: number | null) => {
    setDraft(null);
    const snapped =
      snapToStep(next ?? min, { min, max, step: snapStep }) ?? min;
    if (snapped !== value) setValue(snapped);
  };

  return (
    <div className="number-input kpc-inline">
      <NumberRoot
        disabled={disabled}
        value={current}
        min={min}
        max={max}
        step={snapStep}
        smallStep={snapStep}
        largeStep={step * 10}
        locale={getLocale()}
        format={{
          useGrouping: false,
          minimumFractionDigits: decimals,
          maximumFractionDigits: decimals,
        }}
        onValueChange={(next, details) => {
          if (details.reason === 'input-change') {
            setDraft({ from: value, current: next });
            return;
          }
          // The SDK uses a single step for typing and buttons. A requested
          // capacity can be any whole GiB, even when stepping a full block.
          const stepping =
            details.reason === 'increment-press' ||
            details.reason === 'decrement-press' ||
            details.reason === 'step-key';
          const start = current ?? min;
          if (
            stepping &&
            step !== snapStep &&
            next !== null &&
            Math.abs(next - start) === snapStep
          ) {
            commit(start + Math.sign(next - start) * step);
            return;
          }
          commit(next);
        }}
        onValueCommit={(next, details) => {
          if (details.reason === 'input-change') commit(next);
        }}
      >
        <NumberInputGroup>
          <NumberInputDecrement aria-label={`Decrease${subject}`}>
            −
          </NumberInputDecrement>
          <NumberInputControl
            id={id}
            aria-label={accessibleName}
            // Accept the other keyboard separator before the SDK parses input.
            onInputCapture={(event) => {
              if (!decimals) return;
              const input = event.currentTarget;
              const text = input.value.replace(/[.,]/, decimalSeparator());
              if (
                text === input.value ||
                !/^[^.,]*[.,]?[^.,]*$/.test(input.value)
              )
                return;
              const { selectionStart, selectionEnd } = input;
              input.value = text;
              input.setSelectionRange(selectionStart, selectionEnd);
            }}
          />
          <NumberInputIncrement aria-label={`Increase${subject}`}>
            +
          </NumberInputIncrement>
        </NumberInputGroup>
      </NumberRoot>
      {unit && <span className="number-input-unit">{unit}</span>}
    </div>
  );
}
