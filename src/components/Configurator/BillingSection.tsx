import { useAtom } from 'jotai';
import { SegmentedButton, SegmentedButtonItem } from '@ui5/webcomponents-react';
import config from '../../config.json';
import { timeConsumptionState } from '../../state/additionalConfig/timeConsumptionState';
import { applyConversionRateState } from '../../state/additionalConfig/applyConversionRateState';
import Field from '../common/Field';
import NumberInput from '../common/NumberInput';
import Section from '../common/Section';
import './BillingSection.css';

const { TimeConsumption, ConversionRate, CurrencyCode } = config;

// Common durations for a quick "what does this cost for…" check.
const HOUR_PRESETS = [
  { label: '1 day', hours: 24 },
  { label: '1 week', hours: 7 * 24 },
  { label: '1 month', hours: TimeConsumption.Default },
];

function HoursField() {
  const [hours, setHours] = useAtom(timeConsumptionState);
  return (
    <Field label="Running Hours per Month" htmlFor="hours-input">
      <SegmentedButton
        className="hours-presets"
        accessibleName="Running time presets"
        onSelectionChange={(event) => {
          const selected = Number(event.detail.selectedItems[0]?.dataset.hours);
          if (selected) setHours(selected);
        }}
      >
        {HOUR_PRESETS.map(({ label, hours: presetHours }) => (
          <SegmentedButtonItem
            key={label}
            data-hours={presetHours}
            selected={hours === presetHours}
          >
            {label}
          </SegmentedButtonItem>
        ))}
      </SegmentedButton>
      <NumberInput
        id="hours-input"
        value={hours}
        setValue={setHours}
        min={TimeConsumption.Min}
        max={TimeConsumption.Max}
        step={TimeConsumption.Step}
        unit="h"
      />
    </Field>
  );
}

function ConversionRateField() {
  const [rate, setRate] = useAtom(applyConversionRateState);
  return (
    <Field label="Conversion Rate" htmlFor="conversion-rate-input">
      <NumberInput
        id="conversion-rate-input"
        value={rate}
        setValue={setRate}
        min={ConversionRate.Min}
        max={ConversionRate.Max}
        step={ConversionRate.Step}
        decimals={2}
        unit={`${CurrencyCode} per CU`}
      />
    </Field>
  );
}

export default function BillingSection() {
  return (
    <Section
      id="billing-section"
      title="Billing"
      description={`A full month is ${TimeConsumption.Default} h; lower it for clusters that don't run all month. The conversion rate is what you pay for 1 CU, including any discount: keep ${ConversionRate.Default.toFixed(2)} if unsure, or ask your SAP sales specialist.`}
    >
      <div className="billing-fields">
        <HoursField />
        <ConversionRateField />
      </div>
    </Section>
  );
}
