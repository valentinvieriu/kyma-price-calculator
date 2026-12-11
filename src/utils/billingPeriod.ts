import config from '../config.json';
import type { CostScenario } from '../state/costState';

export interface BillingPeriod {
  // Compact unit used in subtotals and mobile totals, e.g. "month", "week", "day", "500 h".
  unit: string;
  // Suffix form, e.g. "/ month", "/ week", "/ day", "/ 500 h".
  perUnit: string;
  // Short label for the active duration preset or custom hours.
  presetLabel: string;
  // Row label in the calculation equation.
  hoursRowLabel: string;
  usageRowLabel: string;
  costRowLabel: string;
  // Card title for the active scenario.
  summaryTitle: (scenario: CostScenario, canScale: boolean) => string;
}

const SCENARIO_PREFIX: Record<CostScenario, string> = {
  min: 'Minimum',
  estimated: 'Estimated',
  max: 'Maximum',
};

// Hours of a full billing month, the default running time.
export const MONTHLY_HOURS = config.TimeConsumption.Default;

// Durations with their own wording. Anything else is shown as "<n> h".
const PRESET_PERIODS: Record<
  number,
  { noun: string; adjective: string; capitalized: string }
> = {
  [MONTHLY_HOURS]: {
    noun: 'month',
    adjective: 'monthly',
    capitalized: 'Monthly',
  },
  [7 * 24]: { noun: 'week', adjective: 'weekly', capitalized: 'Weekly' },
  [24]: { noun: 'day', adjective: 'daily', capitalized: 'Daily' },
};

const summaryTitleFor =
  (suffix: string): BillingPeriod['summaryTitle'] =>
  (scenario, canScale) =>
    `${canScale ? SCENARIO_PREFIX[scenario] : 'Estimated'} ${suffix}`;

export function describeBillingPeriod(hours: number): BillingPeriod {
  const preset = PRESET_PERIODS[hours];
  if (preset) {
    const { noun, adjective, capitalized } = preset;
    return {
      unit: noun,
      perUnit: `/ ${noun}`,
      presetLabel: `1 ${noun}`,
      hoursRowLabel: `Running Hours per ${noun[0].toUpperCase()}${noun.slice(1)}`,
      usageRowLabel: `${capitalized} Usage`,
      costRowLabel: `${capitalized} Cost`,
      summaryTitle: summaryTitleFor(`${adjective} cost`),
    };
  }
  const label = `${hours} h`;
  return {
    unit: label,
    perUnit: `/ ${label}`,
    presetLabel: label,
    hoursRowLabel: 'Running Hours',
    usageRowLabel: `Usage (${label})`,
    costRowLabel: `Total Cost (${label})`,
    summaryTitle: summaryTitleFor(`cost (${label})`),
  };
}
