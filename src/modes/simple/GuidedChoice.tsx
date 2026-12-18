import RadioChoice from '../../ui/fields/RadioChoice';
import SegmentedChoice from '../../ui/fields/SegmentedChoice';

interface Choice<T extends string> {
  value: T;
  label: string;
  description?: string;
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
  if (variant === 'segments') {
    return (
      <SegmentedChoice
        accessibleName={label}
        options={options}
        value={value}
        onChange={onChange}
      />
    );
  }

  return (
    <RadioChoice
      className={variant === 'list' ? 'guided-list-choice' : undefined}
      accessibleName={label}
      value={value}
      onChange={onChange}
      options={options.map((option) => ({
        value: option.value,
        label: option.label,
        content: variant === 'list' && (
          <span className="guided-choice-label">
            {option.label}{' '}
            {option.description && (
              <span className="guided-help">{option.description}</span>
            )}
          </span>
        ),
      }))}
    />
  );
}
