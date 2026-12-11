import { atom } from 'jotai';
import config from '../../config.json';
import { applyConversionRateState } from '../additionalConfig/applyConversionRateState';
import { timeConsumptionState } from '../additionalConfig/timeConsumptionState';
import { activeScenarioCategoriesAtom } from '../scenarioState';
import { describeBillingPeriod } from '../../utils/billingPeriod';
import {
  formatCost,
  formatCU,
  formatCurrency,
  formatNumber,
} from '../../utils/format';

export interface CalculationRow {
  operator?: string;
  label: string;
  value: string;
  result?: boolean;
}

export interface CalculationView {
  // "720 h" and "0,12 EUR/CU": the two editable assumptions.
  hoursLabel: string;
  rateLabel: string;
  rows: CalculationRow[];
}

export function buildCalculationView(
  hours: number,
  rate: number,
  total: { CU: number; CC: number },
): CalculationView {
  const period = describeBillingPeriod(hours);
  const hoursLabel = `${hours} h`;
  const rateLabel = `${formatCost(rate)} ${config.CurrencyCode}/CU`;
  // Hourly prices are multiples of 0.12, 0.02 and 0.000625 CU, so six
  // decimals show them exactly and the rows multiply out to the total.
  const perHour = `${formatNumber(total.CU / hours, 6)} CU/h`;

  return {
    hoursLabel,
    rateLabel,
    rows: [
      { label: 'Your Cluster, per Hour', value: perHour },
      { operator: '×', label: period.hoursRowLabel, value: hoursLabel },
      {
        operator: '=',
        label: period.usageRowLabel,
        value: formatCU(total.CU),
      },
      { operator: '×', label: 'Conversion Rate', value: rateLabel },
      {
        operator: '=',
        label: period.costRowLabel,
        value: formatCurrency(total.CC),
        result: true,
      },
    ],
  };
}

// The equation behind the total of the inspected scenario.
export const calculationViewAtom = atom<CalculationView>((get) =>
  buildCalculationView(
    get(timeConsumptionState),
    get(applyConversionRateState),
    get(activeScenarioCategoriesAtom).totalCosts,
  ),
);
calculationViewAtom.debugLabel = 'calculationViewAtom';
