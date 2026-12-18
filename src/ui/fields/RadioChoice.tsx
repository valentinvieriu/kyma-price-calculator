import { useId, type ReactNode } from 'react';
import { sourceOf } from '@ui-sdk/core';
import { usePart, usePrimitive } from '@ui-sdk/react/primitive';
import { Label } from '@ui5/webcomponents-react/Label';
import { RadioButton } from '@ui5/webcomponents-react/RadioButton';
import { radioChoice } from './choicePrimitive';

interface Props<T extends string> {
  className?: string;
  accessibleName: string;
  options: readonly {
    value: T;
    label: string;
    disabled?: boolean;
    content?: ReactNode;
  }[];
  value: T | null;
  onChange: (value: T) => void;
}

export default function RadioChoice<T extends string>({
  className,
  accessibleName,
  options,
  value,
  onChange,
}: Props<T>) {
  const name = useId();
  const enabled = options.filter((option) => !option.disabled);
  const handle = usePrimitive(radioChoice, {
    value,
    items: enabled.map((item) => ({ value: item.value, label: item.label })),
    onValueChange(next, details) {
      const option = enabled.find((item) => item.value === next);
      if (!option || option.value === value) return details.cancel();
      onChange(option.value);
    },
  });

  const group = (
    <div className={className}>
      {options.map((option, index) => {
        const id = `${name}-${index}`;
        const select = () => handle.api.setValue(option.value, sourceOf());
        return (
          <div key={option.value}>
            <RadioButton
              id={id}
              name={name}
              value={option.value}
              checked={option.value === value}
              disabled={option.disabled}
              text={option.content ? undefined : option.label}
              accessibleNameRef={option.content ? `${id}-label` : undefined}
              onChange={select}
            />
            {option.content && (
              // UI5 Label focuses its control. A click on a rich label also selects it.
              <Label
                id={`${id}-label`}
                for={id}
                wrappingType="Normal"
                onClick={select}
              >
                {option.content}
              </Label>
            )}
          </div>
        );
      })}
    </div>
  );
  return usePart(
    handle,
    'root',
    {},
    { 'aria-label': accessibleName, render: group },
    'div',
  );
}
