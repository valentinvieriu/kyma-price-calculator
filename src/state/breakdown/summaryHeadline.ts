import { atom } from 'jotai';
import { timeConsumptionState } from '../additionalConfig/timeConsumptionState';
import { canScaleAtom, costRangeAtom, poolCostsAtom } from '../costState';
import { poolsLoadLabel } from '../nodes/loadProfiles';
import {
  activeScenarioCategoriesAtom,
  effectiveScenarioAtom,
} from '../scenarioState';
import type { CostScenario } from '../costState';
import { describeBillingPeriod } from '../../utils/billingPeriod';
import { formatNumber, formatCurrency } from '../../utils/format';

export interface SummaryHeadline {
  scenario: CostScenario;
  canScale: boolean;
  // Card title, e.g. "Estimated monthly cost".
  title: string;
  subtitle: string;
  // Active scenario.
  totalCC: number;
  totalCU: number;
  // "Min ", "Max " or "≈ ": how to read the compact total.
  prefix: string;
  // "up to … with autoscaling"; null when no pool can scale.
  autoscalingHint: string | null;
  // Compact billing period, e.g. "month", and its suffix form "/ month".
  periodUnit: string;
  periodPerUnit: string;
}

export interface SummaryHeadlineInput {
  scenario: CostScenario;
  canScale: boolean;
  hours: number;
  loadLabel: string;
  totals: { CC: number; CU: number };
  minCC: number;
  maxCC: number;
}

export function buildSummaryHeadline({
  scenario,
  canScale,
  hours,
  loadLabel,
  totals,
  minCC,
  maxCC,
}: SummaryHeadlineInput): SummaryHeadline {
  const period = describeBillingPeriod(hours);
  const factor = minCC > 0 ? maxCC / minCC : 1;
  const autoscalingHint = canScale
    ? `up to ${formatCurrency(maxCC)} with autoscaling`
    : null;
  const subtitle = !canScale
    ? 'Pools have a fixed size'
    : scenario === 'min'
      ? 'Every pool at minimum · no scale-out'
      : scenario === 'max'
        ? `Every pool at maximum · ${formatNumber(factor, 1)}× the minimum`
        : `Load: ${loadLabel} · ${autoscalingHint}`;
  const prefix =
    canScale && scenario !== 'estimated'
      ? scenario === 'min'
        ? 'Min '
        : 'Max '
      : '≈ ';

  return {
    scenario,
    canScale,
    title: period.summaryTitle(scenario, canScale),
    subtitle,
    totalCC: totals.CC,
    totalCU: totals.CU,
    prefix,
    autoscalingHint,
    periodUnit: period.unit,
    periodPerUnit: period.perUnit,
  };
}

// What the summary card header and the mobile total bar say about the total
// of the inspected autoscaling scenario.
export const summaryHeadlineAtom = atom<SummaryHeadline>((get) => {
  const range = get(costRangeAtom);
  const { totalCosts } = get(activeScenarioCategoriesAtom);
  return buildSummaryHeadline({
    scenario: get(effectiveScenarioAtom),
    canScale: get(canScaleAtom),
    hours: get(timeConsumptionState),
    loadLabel: poolsLoadLabel(get(poolCostsAtom).map(({ machine }) => machine)),
    totals: totalCosts,
    minCC: range.min.CC,
    maxCC: range.max.CC,
  });
});
summaryHeadlineAtom.debugLabel = 'summaryHeadlineAtom';
