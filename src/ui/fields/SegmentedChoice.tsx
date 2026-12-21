import { sourceOf } from '@ui-sdk/core';
import { usePart, usePrimitive } from '@ui-sdk/react/primitive';
import { SegmentedButton } from '@ui5/webcomponents-react/SegmentedButton';
import { SegmentedButtonItem } from '@ui5/webcomponents-react/SegmentedButtonItem';
import { segmentedChoice } from './choicePrimitive';
import { useField } from './fieldContext';

interface Props<T extends string> {
  id?: string;
  slot?: string;
  className?: string;
  accessibleName: string;
  options: readonly {
    value: T;
    label: string;
    accessibleName?: string;
    disabled?: boolean;
  }[];
  value: T | null;
  onChange: (value: T) => void;
}

export default function SegmentedChoice<T extends string>({
  id,
  slot,
  className,
  accessibleName,
  options,
  value,
  onChange,
}: Props<T>) {
  const field = useField(id);
  const enabled = options.filter((item) => !item.disabled);
  const handle = usePrimitive(segmentedChoice, {
    value,
    items: enabled.map((item) => ({
      value: item.value,
      label: item.accessibleName ?? item.label,
    })),
    onValueChange(next, details) {
      const option = enabled.find((item) => item.value === next);
      if (!option || option.value === value) return details.cancel();
      onChange(option.value);
    },
  });

  // UI5 Single always selects an item. Allow an empty group until an
  // explicit choice is made, including placement in older estimates.
  const button = (
    <SegmentedButton
      id={id}
      slot={slot}
      className={className}
      accessibleName={accessibleName}
      accessibleDescriptionRef={field?.description}
      selectionMode={value === null ? 'Multiple' : 'Single'}
      onSelectionChange={(event) => {
        const next = event.detail.selectedItems[0]?.dataset.value;
        // UI5 emits a custom event without the original key or pointer event.
        if (next !== undefined) handle.api.setValue(next, sourceOf());
      }}
    >
      {options.map((item) => (
        <SegmentedButtonItem
          key={item.value}
          data-value={item.value}
          accessibleName={item.accessibleName}
          selected={item.value === value}
          disabled={item.disabled}
        >
          {item.label}
        </SegmentedButtonItem>
      ))}
    </SegmentedButton>
  );

  return usePart(
    handle,
    'root',
    {},
    {
      'aria-label': accessibleName,
      render: button,
    },
    'div',
  );
}
