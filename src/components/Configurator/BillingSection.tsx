import { useAtom } from 'jotai';
import { SegmentedButton, SegmentedButtonItem } from '@ui5/webcomponents-react';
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

function HoursField() {
  const [hours, setHours] = useAtom(timeConsumptionState);
  return (
    <Field label="Running Hours" htmlFor="hours-input">
      <div className="hours-controls">
        <SegmentedButton
          className="hours-presets"
          accessibleName="Running time presets"
          onSelectionChange={(event) => {
            const selected = presetHours(
              event.detail.selectedItems[0]?.dataset.hours,
            );
            if (selected) setHours(selected);
          }}
        >
          {HOUR_PRESETS.map(({ label, hours: presetValue }) => (
            <SegmentedButtonItem
              key={label}
              data-hours={presetValue}
              selected={hours === presetValue}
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
      </div>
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
