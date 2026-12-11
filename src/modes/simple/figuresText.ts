import { ClusterPlan } from '../../calculatorFunctions/sizing/planCluster';
import {
  formatCost,
  formatCurrency,
  formatNumber,
  plural,
} from '../../utils/format';
import { GuidedAnswers, guidedPeakNodes, isUntouched } from './guidedState';

// The page's key figures as text. The price is kept apart so that it can be
// shown in bold.
export interface FigureParts {
  // "Example: " while the figures are those of an example, else empty.
  lead: string;
  price: string;
  // " per month"
  per: string;
  // Range and size, starting with " · "; empty on the compact title.
  detail: string;
}

export interface FigureInput {
  // Null before a starting point is chosen.
  answers: GuidedAnswers | null;
  // The plan the answers stand for, and whether it is still the configuration.
  plan: ClusterPlan | null;
  inSync: boolean;
  total: number;
  range: { min: number; max: number };
  canScale: boolean;
  // The cluster as configured, for when the answers no longer describe it.
  resources: { nodes: number; vcpus: number; memoryGib: number };
  periodUnit: string;
  // The example cluster shown before a starting point is chosen.
  example: { plan: ClusterPlan; price: number };
}

const planSize = ({ nodes, vmSize }: ClusterPlan) =>
  `${plural(nodes, 'machine')} of ${vmSize.vcpus} vCPU · ${vmSize.memoryGib} GiB`;

export function figureParts({
  answers,
  plan,
  inSync,
  total,
  range,
  canScale,
  resources,
  periodUnit,
  example,
}: FigureInput): FigureParts {
  if (!answers) {
    return {
      lead: 'Example: ',
      price: formatCurrency(example.price),
      per: ' per month',
      detail: ` · ${planSize(example.plan)}`,
    };
  }

  const peak = plan ? guidedPeakNodes(answers, plan) : 0;
  const scales = !!plan && inSync && peak > plan.nodes;
  // Changed in Advanced: the answers no longer describe the cluster, so say
  // what it is as configured.
  const size =
    plan && inSync
      ? planSize(plan)
      : `${plural(resources.nodes, 'machine')} · ${formatNumber(resources.vcpus)} vCPU · ${formatNumber(resources.memoryGib)} GiB`;

  return {
    lead: isUntouched(answers) ? 'Example: ' : '',
    price: formatCurrency(total),
    per: ` per ${periodUnit}`,
    detail:
      (canScale
        ? ` · ${formatCost(range.min)} – ${formatCurrency(range.max)} with autoscaling`
        : '') +
      ` · ${size}` +
      (scales ? `, up to ${plural(peak, 'machine')} at busy times` : ''),
  };
}
