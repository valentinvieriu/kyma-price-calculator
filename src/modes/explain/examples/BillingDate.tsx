import { DatePicker } from '@ui5/webcomponents-react/DatePicker';
import { parseIsoDate } from '../usageStatement';

interface Props {
  boundary: 'start' | 'end';
  value: string;
  disabled: boolean;
  onChange: (date: string) => void;
}

// Keep calendar days as ISO strings so no local time offset moves a UTC
// boundary. Explain still checks incomplete and reversed periods.
export default function BillingDate({
  boundary,
  value,
  disabled,
  onChange,
}: Props) {
  return (
    <DatePicker
      id={`examples-${boundary}`}
      className="examples-date"
      accessibleName={`Billing period ${boundary}`}
      primaryCalendarType="Gregorian"
      valueFormat="yyyy-MM-dd"
      displayFormat="yyyy-MM-dd"
      value={parseIsoDate(value) === null ? '' : value}
      disabled={disabled}
      onChange={(event) => {
        const { valid, value: date } = event.detail;
        if (date && !valid) return event.preventDefault();
        onChange(date);
      }}
    />
  );
}
