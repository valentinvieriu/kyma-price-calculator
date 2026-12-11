import { ReactNode } from 'react';
import { useAtomValue } from 'jotai';
import { clusterResources } from '../../calculatorFunctions/resources/calculateResources';
import {
  canScaleAtom,
  costRangeAtom,
  machineSetupsAtom,
  totalCostsAtom,
} from '../../state/costState';
import {
  formatCost,
  formatCurrency,
  formatNumber,
  plural,
} from '../../utils/format';
import {
  GuidedAnswers,
  guidedInSyncAtom,
  guidedPeakNodes,
  guidedPlanAtom,
  isUntouched,
} from './guidedState';
import { billingPeriodAtom } from '../../state/additionalConfig/billingPeriodState';
import { examplePlan, examplePrice } from './GuidedStart';

// The page's key figures in one line, for the title's subheading: the price
// with its range, and the size of the cluster. Before a starting point is
// chosen they are those of the example cluster, and say so. (A line instead of
// a header band, so the questions keep the height.)
//
// On a phone the title shows the total alone (`compact`).
export default function useGuidedFigures(answers: GuidedAnswers | null): {
  figures: ReactNode;
  compact: ReactNode;
} {
  const plan = useAtomValue(guidedPlanAtom);
  const inSync = useAtomValue(guidedInSyncAtom);
  const total = useAtomValue(totalCostsAtom);
  const range = useAtomValue(costRangeAtom);
  const canScale = useAtomValue(canScaleAtom);
  const machines = useAtomValue(machineSetupsAtom);
  const period = useAtomValue(billingPeriodAtom);

  if (!answers) {
    const exampleTotal = (
      <>
        Example: <strong>{formatCurrency(examplePrice)}</strong> per month
      </>
    );
    return {
      figures: (
        <>
          {exampleTotal} · {plural(examplePlan.nodes, 'machine')} of{' '}
          {examplePlan.vmSize.vcpus} vCPU · {examplePlan.vmSize.memoryGib} GiB
        </>
      ),
      compact: exampleTotal,
    };
  }

  const peak = plan ? guidedPeakNodes(answers, plan) : 0;
  const scales = !!plan && inSync && peak > plan.nodes;
  // Changed in Advanced: the answers no longer describe the cluster, so say
  // what it is as configured.
  const resources = clusterResources(machines);
  const size =
    plan && inSync
      ? `${plural(plan.nodes, 'machine')} of ${plan.vmSize.vcpus} vCPU · ${plan.vmSize.memoryGib} GiB`
      : `${plural(resources.nodes, 'machine')} · ${formatNumber(resources.vcpus)} vCPU · ${formatNumber(resources.memoryGib)} GiB`;

  const totalOnly = (
    <>
      {isUntouched(answers) && 'Example: '}
      <strong>{formatCurrency(total.CC)}</strong> per {period.unit}
    </>
  );
  return {
    figures: (
      <>
        {totalOnly}
        {canScale &&
          ` · ${formatCost(range.min.CC)} – ${formatCurrency(range.max.CC)} with autoscaling`}
        {` · ${size}`}
        {scales && `, up to ${plural(peak, 'machine')} at busy times`}
      </>
    ),
    compact: totalOnly,
  };
}
