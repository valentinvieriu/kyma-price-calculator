import {
  Select as SelectRoot,
  SelectContent,
  SelectItem,
  SelectItemText,
  SelectTrigger,
  SelectValue,
} from '@ui-sdk/react/select';
import './fields.css';

interface Option {
  value: string;
  label: string;
  disabled?: boolean;
  additionalText?: string;
  description?: string;
}

interface Props {
  id?: string;
  slot?: string;
  className?: string;
  accessibleName: string;
  value: string | null;
  options: readonly Option[];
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
  disabled,
  placeholder,
}: Props) {
  const selector = (
    <SelectRoot
      items={[...options]}
      value={value}
      disabled={disabled}
      onValueChange={(next, details) => {
        if (
          next === null ||
          !options.some((item) => item.value === next && !item.disabled)
        ) {
          return details.cancel();
        }
        onChange(next);
      }}
    >
      <SelectTrigger
        id={id}
        className={['kpc-select', className].filter(Boolean).join(' ')}
        aria-label={accessibleName}
      >
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent className="kpc-select-list" align="start" sideOffset={4}>
        {options.map((option) => (
          <SelectItem
            key={option.value}
            value={option.value}
            label={option.label}
            disabled={option.disabled}
            title={option.description}
          >
            <SelectItemText>{option.label}</SelectItemText>
            {option.additionalText && (
              <span className="caption">{option.additionalText}</span>
            )}
          </SelectItem>
        ))}
      </SelectContent>
    </SelectRoot>
  );
  // A Fiori shell slot must contain the trigger and its popup together.
  return slot ? <div slot={slot}>{selector}</div> : selector;
}
