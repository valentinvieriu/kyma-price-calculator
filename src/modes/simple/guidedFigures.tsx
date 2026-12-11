import { ReactNode } from 'react';
import { useAtomValue } from 'jotai';
import { clusterResources } from '../../calculatorFunctions/resources/calculateResources';
import {
  canScaleAtom,
  costRangeAtom,
  machineSetupsAtom,
  totalCostsAtom,
} from '../../state/costState';
import { GuidedAnswers, guidedInSyncAtom, guidedPlanAtom } from './guidedState';
import { billingPeriodAtom } from '../../state/additionalConfig/billingPeriodState';
import { examplePlan, examplePrice } from './GuidedStart';
import { figureParts } from './figuresText';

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

  const { lead, price, per, detail } = figureParts({
    answers,
    plan,
    inSync,
    total: total.CC,
    range: { min: range.min.CC, max: range.max.CC },
    canScale,
    resources: clusterResources(machines),
    periodUnit: period.unit,
    example: { plan: examplePlan, price: examplePrice },
  });
  const totalOnly = (
    <>
      {lead}
      <strong>{price}</strong>
      {per}
    </>
  );
  return {
    figures: (
      <>
        {totalOnly}
        {detail}
      </>
    ),
    compact: totalOnly,
  };
}
