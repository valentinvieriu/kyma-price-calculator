import { ClusterPlan } from '../../calculatorFunctions/sizing/planCluster';
import {
  type CostPrecision,
  formatCurrency,
  formatNumber,
  plural,
} from '../../utils/format';
import { GuidedAnswers, guidedPeakNodes, isUntouched } from './guidedState';

// The page's key figures as text: the price, for the footer of a narrow
// screen, and the size of the cluster, for the result's heading.
export interface FigureParts {
  // "Example: " while the figures are those of an example, else empty.
  lead: string;
  price: string;
  // " per month"
  per: string;
  // The cluster: "3 machines of 2 vCPU · 8 GiB RAM", with the busy-time peak.
  size: string;
}

export interface FigureInput {
  // Null before a starting point is chosen.
  answers: GuidedAnswers | null;
  // The plan the answers stand for, and whether it is still the configuration.
  plan: ClusterPlan | null;
  inSync: boolean;
  total: number;
  precision?: CostPrecision;
  // The cluster as configured, for when the answers no longer describe it.
  resources: { nodes: number; vcpus: number; memoryGib: number };
  periodUnit: string;
  // The example cluster shown before a starting point is chosen.
  example: { plan: ClusterPlan; price: number };
}

const planSize = ({ nodes, vmSize }: ClusterPlan) =>
  `${plural(nodes, 'machine')} of ${vmSize.vcpus} vCPU · ${vmSize.memoryGib} GiB RAM`;

export function figureParts({
  answers,
  plan,
  inSync,
  total,
  precision,
  resources,
  periodUnit,
  example,
}: FigureInput): FigureParts {
  if (!answers) {
    return {
      lead: 'Example: ',
      price: formatCurrency(example.price, precision),
      per: ' per month',
      size: planSize(example.plan),
    };
  }

  const peak = plan ? guidedPeakNodes(answers, plan) : 0;
  const scales = !!plan && inSync && peak > plan.nodes;
  // Changed in Advanced: the answers no longer describe the cluster, so say
  // what it is as configured.
  const size =
    plan && inSync
      ? planSize(plan)
      : `${plural(resources.nodes, 'machine')} · ${formatNumber(resources.vcpus)} vCPU · ${formatNumber(resources.memoryGib)} GiB RAM`;

  return {
    lead: isUntouched(answers) ? 'Example: ' : '',
    price: formatCurrency(total, precision),
    per: ` per ${periodUnit}`,
    size:
      size + (scales ? `, up to ${plural(peak, 'machine')} at busy times` : ''),
  };
}
