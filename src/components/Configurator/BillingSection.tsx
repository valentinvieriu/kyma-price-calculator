import { useAtom } from 'jotai';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@ui-sdk/react/segmented-control';
import config from '../../config.json';
import { timeConsumptionState } from '../../state/additionalConfig/timeConsumptionState';
import { applyConversionRateState } from '../../state/additionalConfig/applyConversionRateState';
import {
  HOUR_PRESETS,
  presetHours,
} from '../../state/additionalConfig/billingText';
import Field from '../common/Field';
import NumberInput from '../common/NumberInput';
import Section from '../common/Section';
import './BillingSection.css';

const { TimeConsumption, ConversionRate, CurrencyCode } = config;

function HoursPresets({
  hours,
  onSelect,
}: {
  hours: number;
  onSelect: (hours: number) => void;
}) {
  const current = presetHours(String(hours));
  return (
    <SegmentedControl
      aria-label="Running time presets"
      className="kpc-segments hours-presets"
      value={current === null ? null : String(current)}
      onValueChange={(value, details) => {
        const preset = presetHours(value);
        if (preset === null) return details.cancel();
        onSelect(preset);
      }}
    >
      {HOUR_PRESETS.map((item) => (
        <SegmentedControlItem key={item.hours} value={String(item.hours)}>
          {item.label}
        </SegmentedControlItem>
      ))}
    </SegmentedControl>
  );
}

function HoursField() {
  const [hours, setHours] = useAtom(timeConsumptionState);
  const label = 'Running Hours';
  return (
    <Field label={label} htmlFor="hours-input">
      <div className="hours-controls">
        <HoursPresets hours={hours} onSelect={setHours} />
        <NumberInput
          id="hours-input"
          accessibleName={label}
          value={hours}
          setValue={setHours}
          min={TimeConsumption.Min}
          max={TimeConsumption.Max}
          step={TimeConsumption.Step}
          unit="h"
        />
      </div>
    </Field>
  );
}

function ConversionRateField() {
  const [rate, setRate] = useAtom(applyConversionRateState);
  const label = 'Conversion Rate';
  return (
    <Field label={label} htmlFor="conversion-rate-input">
      <NumberInput
        id="conversion-rate-input"
        accessibleName={label}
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
