import { useAtomValue } from 'jotai';
import { clusterResources } from '../../calculatorFunctions/resources/calculateResources';
import {
  machineSetupsAtom,
  totalCostsAtom,
  costRangeAtom,
  canScaleAtom,
} from '../../state/costState';
import {
  GuidedAnswers,
  guidedInSyncAtom,
  guidedPlanAtom,
  isUntouched,
} from './guidedState';
import { billingPeriodAtom } from '../../state/additionalConfig/billingPeriodState';
import { costPrecisionAtom } from '../../state/displaySettings';
import { examplePlan, examplePrice } from './GuidedStart';
import { formatEstimate } from '../../utils/format';
import { figureParts } from './figuresText';

// The size of the cluster, for the result page's heading (the estimate card
// carries the price), and the price in pieces, for the footer of a narrow
// screen, which shows the price and its period only.
export default function useGuidedFigures(answers: GuidedAnswers | null): {
  cluster: string;
  parts: { price: string; per: string; estimate: string };
} {
  const plan = useAtomValue(guidedPlanAtom);
  const { total, period, estimate, inSync, precision } = useGuidedCost(answers);
  const machines = useAtomValue(machineSetupsAtom);

  const { price, per, size } = figureParts({
    answers,
    plan,
    inSync,
    total: total.CC,
    precision,
    resources: clusterResources(machines),
    periodUnit: period.unit,
    example: { plan: examplePlan, price: examplePrice },
  });
  return { cluster: size, parts: { price, per, estimate } };
}

// Both the desktop card and the compact footer publish this same estimate.
export function useGuidedCost(answers: GuidedAnswers | null) {
  const total = useAtomValue(totalCostsAtom);
  const precision = useAtomValue(costPrecisionAtom);
  const period = useAtomValue(billingPeriodAtom);
  const canScale = useAtomValue(canScaleAtom);
  const range = useAtomValue(costRangeAtom);
  const inSync = useAtomValue(guidedInSyncAtom);
  const label =
    answers && inSync && isUntouched(answers)
      ? 'Example Cost'
      : 'Estimated Cost';
  return {
    total,
    precision,
    period,
    canScale,
    range,
    inSync,
    label,
    estimate: formatEstimate(
      label,
      total,
      period.unit,
      precision,
      canScale ? range : undefined,
    ),
  };
}
