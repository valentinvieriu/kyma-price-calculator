import { useEffect, useRef, useState } from 'react';
import { StepInput } from '@ui5/webcomponents-react';
import { decimalSeparator } from '../../utils/format';
import snapToStep from '../../utils/snapToStep';
import './NumberInput.css';

interface Props {
  id: string;
  value: number;
  setValue: (value: number) => void;
  min: number;
  max: number;
  // Increment of the +/− buttons.
  step: number;
  // Granularity of typed values; defaults to `step`. Storage uses 1 GiB so
  // users can enter what they actually need and see how it is billed.
  snapStep?: number;
  decimals?: number;
  unit?: string;
  accessibleName?: string;
}

// StepInput that corrects typed values (range, granularity) instead of
// flagging them as invalid.
export default function NumberInput({
  id,
  value,
  setValue,
  min,
  max,
  step,
  snapStep = step,
  decimals = 0,
  unit,
  accessibleName,
}: Props) {
  // UI5 caches the displayed text after a +/− click and ignores later value
  // changes from outside (Reset, a shared link). Remount the field when the
  // value changes to something it did not emit itself.
  const [emitted, setEmitted] = useState(value);
  const [previous, setPrevious] = useState(value);
  const [generation, setGeneration] = useState(0);
  if (value !== previous) {
    setPrevious(value);
    if (value !== emitted) setGeneration((g) => g + 1);
  }

  // Someone typing 0,85 on an English keyboard setup, or 0.85 on a German
  // one, means the same number. The field reads only its locale's separator,
  // so the other one is swapped as it is typed.
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = box.current;
    if (!element || decimals === 0) return;
    const swap = (event: Event) => {
      const input = event.composedPath()[0];
      if (!(input instanceof HTMLInputElement)) return;
      const separator = decimalSeparator();
      const text = input.value.replace(/[.,]/, separator);
      if (text === input.value || !/^[^.,]*[.,]?[^.,]*$/.test(input.value)) {
        return;
      }
      const { selectionStart, selectionEnd } = input;
      input.value = text;
      input.setSelectionRange(selectionStart, selectionEnd);
    };
    // Capturing, so it runs before the field's own handler reads the text.
    element.addEventListener('input', swap, true);
    return () => element.removeEventListener('input', swap, true);
  }, [decimals]);

  return (
    <div className="number-input" ref={box}>
      <StepInput
        key={generation}
        id={id}
        value={value}
        min={min}
        max={max}
        step={step}
        valuePrecision={decimals}
        accessibleName={accessibleName}
        // UI5 marks "0.8" as invalid when two decimals are configured, and
        // out-of-range values too; both are corrected on change below.
        onValueStateChange={(event) => event.preventDefault()}
        onChange={(event) => {
          const snapped =
            snapToStep(Number(event.target.value), {
              min,
              max,
              step: snapStep,
            }) ?? min;
          // The prop may not change (e.g. 40 snaps back to the current 32), so
          // also correct what the field displays.
          event.target.value = snapped;
          setEmitted(snapped);
          setValue(snapped);
        }}
      />
      {unit && <span className="number-input-unit">{unit}</span>}
    </div>
  );
}
