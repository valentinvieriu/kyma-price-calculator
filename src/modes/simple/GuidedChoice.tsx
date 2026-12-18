import { useId } from 'react';
import { Radio, RadioGroup, RadioIndicator } from '@ui-sdk/react/radio';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@ui-sdk/react/segmented-control';
import { Icon } from '@ui5/webcomponents-react';
import '../../ui/fields/fields.css';

interface Choice<T extends string> {
  value: T;
  label: string;
  description?: string;
  icon?: string;
}

interface Props<T extends string> {
  label: string;
  options: readonly Choice<T>[];
  value: T | null;
  onChange: (choice: T) => void;
  variant?: 'segments' | 'list' | 'radios';
}

export default function GuidedChoice<T extends string>({
  label,
  options,
  value,
  onChange,
  variant = 'segments',
}: Props<T>) {
  const id = useId();
  const choose = (next: string | null, details: { cancel: () => void }) => {
    const item = options.find((option) => option.value === next);
    if (!item) return details.cancel();
    if (item.value !== value) onChange(item.value);
  };

  if (variant === 'segments') {
    return (
      <SegmentedControl
        className="kpc-segments"
        aria-label={label}
        value={value}
        onValueChange={choose}
      >
        {options.map((option) => (
          <SegmentedControlItem key={option.value} value={option.value}>
            {option.label}
          </SegmentedControlItem>
        ))}
      </SegmentedControl>
    );
  }

  return (
    <RadioGroup
      className={
        variant === 'list' ? 'kpc-radios guided-list-choice' : 'kpc-radios'
      }
      aria-label={label}
      value={value}
      onValueChange={choose}
    >
      {options.map((option) => (
        <label key={option.value}>
          <Radio
            value={option.value}
            aria-label={option.label}
            aria-describedby={
              option.description ? id + option.value : undefined
            }
          >
            <RadioIndicator />
          </Radio>
          {option.icon && <Icon name={option.icon} mode="Decorative" />}
          <span>
            {option.label}
            {option.description && (
              <span id={id + option.value} className="guided-help">
                {option.description}
              </span>
            )}
          </span>
        </label>
      ))}
    </RadioGroup>
  );
}
