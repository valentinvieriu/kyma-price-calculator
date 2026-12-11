import { useAtomValue } from 'jotai';
import { clusterResources } from '../../calculatorFunctions/resources/calculateResources';
import { machineSetupsAtom, totalCostsAtom } from '../../state/costState';
import { GuidedAnswers, guidedInSyncAtom, guidedPlanAtom } from './guidedState';
import { billingPeriodAtom } from '../../state/additionalConfig/billingPeriodState';
import { examplePlan, examplePrice } from './GuidedStart';
import { figureParts } from './figuresText';

// The size of the cluster, for the result page's heading (the estimate card
// carries the price), and the price in pieces, for the footer of a narrow
// screen, which shows the price and its period only.
export default function useGuidedFigures(answers: GuidedAnswers | null): {
  cluster: string;
  parts: { lead: string; price: string; per: string };
} {
  const plan = useAtomValue(guidedPlanAtom);
  const inSync = useAtomValue(guidedInSyncAtom);
  const total = useAtomValue(totalCostsAtom);
  const machines = useAtomValue(machineSetupsAtom);
  const period = useAtomValue(billingPeriodAtom);

  const { lead, price, per, size } = figureParts({
    answers,
    plan,
    inSync,
    total: total.CC,
    resources: clusterResources(machines),
    periodUnit: period.unit,
    example: { plan: examplePlan, price: examplePrice },
  });
  return { cluster: size, parts: { lead, price, per } };
}
