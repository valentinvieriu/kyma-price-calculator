import {
  CalendarDay,
  CalendarGrid,
  CalendarHeading,
  CalendarNext,
  CalendarPrevious,
  CalendarWeekday,
  CalendarWeekdays,
  CalendarWeeks,
  DatePicker,
  DatePickerContent,
  DatePickerInput,
  DatePickerTrigger,
} from '@ui-sdk/react/date-picker';
import { Icon } from '@ui5/webcomponents-react';
import { getLocale } from '../../../utils/format';
import { parseIsoDate } from '../usageStatement';

interface Props {
  boundary: 'start' | 'end';
  value: string;
  disabled: boolean;
  onChange: (date: string) => void;
}

// Two independent dates let the builder exercise reversed and incomplete
// periods. Only Explain's parser decides whether the statement is valid.
export default function BillingDate({
  boundary,
  value,
  disabled,
  onChange,
}: Props) {
  return (
    <DatePicker
      locale={getLocale()}
      timeZone="UTC"
      value={parseIsoDate(value) === null ? null : value}
      disabled={disabled}
      onValueChange={(next, details) => {
        if (Array.isArray(next)) return details.cancel();
        onChange(next ?? '');
      }}
    >
      <div className="examples-date">
        <DatePickerInput
          id={`examples-${boundary}`}
          className="kpc-input"
          aria-label={`Billing period ${boundary}`}
        />
        <DatePickerTrigger
          className="kpc-button"
          aria-label={`Choose billing period ${boundary}`}
        >
          <Icon name="appointment-2" mode="Decorative" />
        </DatePickerTrigger>
      </div>
      <DatePickerContent
        className="examples-calendar"
        data-agent-hidden
        sideOffset={4}
      >
        <div className="kpc-inline">
          <CalendarPrevious className="kpc-button">
            <Icon name="navigation-left-arrow" mode="Decorative" />
          </CalendarPrevious>
          <CalendarHeading />
          <CalendarNext className="kpc-button">
            <Icon name="navigation-right-arrow" mode="Decorative" />
          </CalendarNext>
        </div>
        <CalendarGrid>
          <CalendarWeekdays>
            {(index) => <CalendarWeekday index={index} />}
          </CalendarWeekdays>
          <CalendarWeeks>
            {(cell) => <CalendarDay value={cell.date} />}
          </CalendarWeeks>
        </CalendarGrid>
      </DatePickerContent>
    </DatePicker>
  );
}
