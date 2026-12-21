import { type ReactNode, useRef, useState } from 'react';
import { sourceOf } from '@ui-sdk/core';
import { usePart, usePrimitive } from '@ui-sdk/react/primitive';
import { Option } from '@ui5/webcomponents-react/Option';
import { OptionCustom } from '@ui5/webcomponents-react/OptionCustom';
import {
  Select as Ui5Select,
  type SelectDomRef,
} from '@ui5/webcomponents-react/Select';
import { selectChoice } from './choicePrimitive';
import { useField } from './fieldContext';
import './fields.css';

interface Choice {
  value: string;
  label: string;
  disabled?: boolean;
  additionalText?: string;
  description?: string;
  // The label, additional text and description must explain the visual.
  preview?: ReactNode;
  // For a row with several aligned values, supply accessible text in the
  // content itself. The label still identifies the choice to the SDK.
  content?: ReactNode;
  displayText?: string;
}

interface Props {
  id?: string;
  slot?: string;
  className?: string;
  accessibleName: string;
  value: string | null;
  options: readonly Choice[];
  onChange: (value: string) => void;
  disabled?: boolean;
  placeholder?: string;
}

export default function Select({
  id,
  slot,
  className,
  accessibleName,
  value,
  options,
  onChange,
  disabled = false,
  placeholder,
}: Props) {
  const field = useField(id);
  const control = useRef<SelectDomRef>(null);
  const [open, setOpen] = useState(false);
  // UI5 Option has no disabled state. Keep keyboard and agent choices identical.
  const enabled = options.filter((item) => !item.disabled);
  const handle = usePrimitive(selectChoice, {
    value,
    items: enabled.map((item) => ({ value: item.value, label: item.label })),
    open,
    disabled,
    onValueChange(next, details) {
      if (disabled || !enabled.some((item) => item.value === next)) {
        return details.cancel();
      }
      // UI5 closes on a user choice. An SDK write bypasses that interaction.
      if (open && details.source === 'agent') {
        handle.api.setOpen(false, details.source);
      }
      onChange(next);
    },
    onOpenChange(next, details) {
      if (open === next) return;
      // Select exposes open/close notifications but no writable open property.
      const trigger = control.current?.getFocusDomRef();
      if (disabled || !trigger) return details.cancel();
      trigger.click();
      setOpen(next);
    },
  });

  const select = (
    <Ui5Select
      ref={control}
      id={id}
      slot={slot}
      className={['kpc-select', className].filter(Boolean).join(' ')}
      accessibleName={accessibleName}
      accessibleDescriptionRef={field?.description}
      value={value ?? ''}
      label={
        value === null && placeholder ? <span>{placeholder}</span> : undefined
      }
      disabled={disabled}
      onOpen={({ target }) => {
        // A quick Enter or Escape can close UI5 before its open animation ends.
        if (target.getFocusDomRef()?.getAttribute('aria-expanded') === 'true') {
          setOpen(true);
        }
      }}
      onClose={() => setOpen(false)}
      onChange={(event) => {
        const next = event.detail.selectedOption.value;
        if (next !== undefined) handle.api.setValue(next, sourceOf());
      }}
    >
      {enabled.map((item) =>
        item.preview || item.content ? (
          <OptionCustom
            key={item.value}
            value={item.value}
            displayText={item.displayText ?? item.label}
          >
            {item.content ?? (
              <span className="kpc-option">
                <span className="kpc-option-label">{item.label}</span>
                {item.additionalText && (
                  <span className="kpc-option-value">
                    {item.additionalText}
                  </span>
                )}
                {item.description && (
                  <span className="kpc-option-description">
                    {item.description}
                  </span>
                )}
                <span className="kpc-option-preview" aria-hidden="true">
                  {item.preview}
                </span>
              </span>
            )}
          </OptionCustom>
        ) : (
          <Option
            key={item.value}
            value={item.value}
            tooltip={item.description}
            additionalText={item.additionalText}
          >
            {item.label}
          </Option>
        ),
      )}
    </Ui5Select>
  );

  return usePart(
    handle,
    'root',
    {},
    {
      'aria-label': accessibleName,
      'aria-describedby': field?.description,
      render: select,
    },
    'div',
  );
}
