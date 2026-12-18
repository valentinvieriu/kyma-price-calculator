import { useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { sourceOf } from '@ui-sdk/core';
import { usePart, usePrimitive } from '@ui-sdk/react/primitive';
import { getLanguage } from '@ui5/webcomponents-base/dist/config/Language.js';
import { renderFinished } from '@ui5/webcomponents-base/dist/Render.js';
import {
  StepInput,
  type StepInputDomRef,
} from '@ui5/webcomponents-react/StepInput';
import { useField } from '../../ui/fields/fieldContext';
import { numberInput } from '../../ui/fields/numberPrimitive';
import { decimalSeparator } from '../../utils/format';
import snapToStep from '../../utils/snapToStep';
import './NumberInput.css';

// Convert the other keyboard separator before UI5 interprets it as grouping.
function localizeDecimal(event: FormEvent) {
  const input = event.nativeEvent.composedPath()[0];
  if (!(input instanceof HTMLInputElement)) return;
  // StepInput falls back to the first preferred language, which can differ
  // from navigator.language used for the surrounding estimate.
  const language =
    getLanguage() || navigator.languages[0] || navigator.language;
  const text = input.value.replace(/[.,]/, decimalSeparator(language));
  if (text === input.value || !/^[^.,]*[.,]?[^.,]*$/.test(input.value)) return;
  const { selectionStart, selectionEnd } = input;
  input.value = text;
  input.setSelectionRange(selectionStart, selectionEnd);
}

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
  centered?: boolean;
  accessibleName?: string;
}

export default function NumberInput({
  id,
  value,
  setValue,
  min,
  max = Number.MAX_SAFE_INTEGER,
  disabled = false,
  step,
  snapStep = step,
  decimals = 0,
  unit,
  centered = false,
  accessibleName,
}: Props) {
  const field = useField(id);
  const name = accessibleName ?? field?.label;

  // UI5 retains its last stepped text after a button press. Reset that draft
  // when a preset, shared link or agent changes the controlled quantity.
  const [editor, setEditor] = useState({ value, key: 0 });
  if (editor.value !== value) setEditor({ value, key: editor.key + 1 });
  const control = useRef<StepInputDomRef>(null);
  const focused = useRef(false);
  useLayoutEffect(() => {
    const restoreFocus = editor.key > 0 && focused.current;
    if (!centered && !restoreFocus) return;
    void renderFinished().then(() => {
      // UI5 creates the Input host after the StepInput. Only its public focus
      // target controls text alignment between the two step buttons.
      const input = control.current?.getFocusDomRef();
      if (input && centered) input.style.textAlign = 'center';
      if (restoreFocus && document.activeElement === document.body)
        void control.current?.focus();
    });
  }, [centered, editor.key]);

  const range = { min, max, step: snapStep };
  const handle = usePrimitive(numberInput, {
    ...range,
    value,
    disabled,
    onValueChange(next, details) {
      const snapped = snapToStep(next, range);
      if (disabled || snapped === null) return details.cancel();
      // Keep a valid UI5 edit in place. Reset corrected text even if it
      // snaps back to the current quantity and the parent won't rerender.
      if (control.current?.value === next) {
        setEditor({
          value: snapped,
          key: next === snapped ? editor.key : editor.key + 1,
        });
      }
      if (snapped !== value) setValue(snapped);
    },
  });
  const stepInput = (
    <StepInput
      ref={control}
      key={editor.key}
      id={id}
      value={value}
      disabled={disabled}
      min={min}
      max={max}
      step={step}
      valuePrecision={decimals}
      accessibleName={name}
      // Range and precision are corrected at commit rather than flagged as errors.
      onValueStateChange={(event) => event.preventDefault()}
      onChange={(event) => handle.api.setValue(event.target.value, sourceOf())}
    />
  );
  const input = usePart(
    handle,
    'root',
    {},
    {
      'aria-label': name,
      'aria-describedby': field?.description,
      render: stepInput,
    },
    'div',
  );

  return (
    <div
      className="number-input kpc-inline"
      onInputCapture={decimals ? localizeDecimal : undefined}
      onFocus={() => {
        focused.current = true;
      }}
      onBlur={() => {
        focused.current = false;
      }}
    >
      {input}
      {unit && <span className="number-input-unit">{unit}</span>}
    </div>
  );
}
