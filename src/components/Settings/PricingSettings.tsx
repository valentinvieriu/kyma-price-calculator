import { useAtom, useAtomValue } from 'jotai';
import config from '../../config.json';
import { formatCU, formatCurrency, formatEstimate } from '../../utils/format';
import { billingPeriodAtom } from '../../state/additionalConfig/billingPeriodState';
import { costPrecisionAtom } from '../../state/displaySettings';
import {
  activeScenarioCategoriesAtom,
  effectiveScenarioAtom,
} from '../../state/scenarioState';
import { timeConsumptionState } from '../../state/additionalConfig/timeConsumptionState';
import { applyConversionRateState } from '../../state/additionalConfig/applyConversionRateState';
import {
  HOUR_PRESETS,
  presetHours,
} from '../../state/additionalConfig/billingText';
import SegmentedChoice from '../../ui/fields/SegmentedChoice';
import Field from '../common/Field';
import NumberInput from '../common/NumberInput';
import HeaderKpi from '../PageLayout/HeaderKpi';
import { HERO_LABELS } from '../Summary/heroLabels';

const { TimeConsumption, ConversionRate, CurrencyCode } = config;
const presetOptions = HOUR_PRESETS.map(({ label, hours }) => ({
  label,
  value: String(hours),
}));

function HoursPresets({
  hours,
  onSelect,
}: {
  hours: number;
  onSelect: (hours: number) => void;
}) {
  const current = presetHours(String(hours));
  return (
    <SegmentedChoice
      accessibleName="Running time presets"
      className="hours-presets"
      options={presetOptions}
      value={current === null ? null : String(current)}
      onChange={(value) => onSelect(Number(value))}
    />
  );
}

function HoursField() {
  const [hours, setHours] = useAtom(timeConsumptionState);
  const label = 'Running Hours';
  return (
    <Field label={label} htmlFor="hours-input">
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
    </Field>
  );
}

function UnitPriceField() {
  const [rate, setRate] = useAtom(applyConversionRateState);
  const label = 'Price per CU';
  return (
    <Field label={label} htmlFor="price-per-cu-input">
      <NumberInput
        id="price-per-cu-input"
        accessibleName={label}
        value={rate}
        setValue={setRate}
        min={ConversionRate.Min}
        max={ConversionRate.Max}
        step={ConversionRate.Step}
        decimals={2}
        unit={CurrencyCode}
      />
    </Field>
  );
}

function PricingPreview() {
  const { totalCosts } = useAtomValue(activeScenarioCategoriesAtom);
  const label = HERO_LABELS[useAtomValue(effectiveScenarioAtom)];
  const { unit } = useAtomValue(billingPeriodAtom);
  const precision = useAtomValue(costPrecisionAtom);
  return (
    <HeaderKpi
      estimate={formatEstimate(label, totalCosts, unit, precision)}
      label={label}
      value={formatCurrency(totalCosts.CC, precision)}
      caption={`per ${unit} · ${formatCU(totalCosts.CU, precision)}`}
    />
  );
}

export default function PricingSettings() {
  return (
    <>
      <HoursField />
      <UnitPriceField />
      <div className="pricing-preview">
        <PricingPreview />
      </div>
      <span className="caption">
        Shared links include the running hours and price per CU for this
        estimate.
      </span>
    </>
  );
}
