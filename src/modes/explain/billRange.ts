import config from '../../config.json';
import { nodeHourlyRate } from '../../calculatorFunctions/rates';
import type { ConfigSnapshot } from '../../state/configSnapshot';
import {
  formatCurrency,
  formatNumber,
  formatPercent,
} from '../../utils/format';
import { CHECK_TOLERANCE, Statement } from './statement';

// What one pool of a configuration can do over a billed period: its price
// per node and hour, and how many nodes it keeps at least and at most.
export interface BillPool {
  nodeRate: number;
  minNodes: number;
  maxNodes: number;
}

// The pools of a configuration, as a bill's range uses them. Of a
// configuration only the pools matter for a bill: storage, Redis, running
// hours and the conversion rate come from the bill itself.
export function billPools({
  pools,
}: Pick<ConfigSnapshot, 'pools'>): BillPool[] {
  return pools.map((pool) => {
    const type =
      config.nodeConfig.MachineTypes.find(
        ({ value }) => value === pool.machineType,
      ) ?? config.nodeConfig.MachineTypes[0];
    const size =
      type.VMSizeOptions.find(({ value }) => value === pool.vmSize) ??
      type.VMSizeOptions[0];
    return {
      nodeRate: nodeHourlyRate(size.computeUnits, type.multiple),
      minNodes: pool.nodes,
      // A pool that does not autoscale has its minimum as its maximum.
      maxNodes:
        pool.autoscaling === false
          ? pool.nodes
          : Math.max(pool.nodes, pool.maxNodes),
    };
  });
}

// Where the bill landed against the configuration's two ends.
//   at-minimum: within tolerance of the minimum (also inside the range)
//   within:     between the two ends
//   below / above: outside them
export type BillPosition = 'at-minimum' | 'within' | 'below' | 'above';

export interface BillRange {
  periodHours: number;
  minCU: number;
  maxCU: number;
  billedCU: number;
  position: BillPosition;
  // (billed - min) / (max - min), 0 when the two ends are the same.
  fraction: number;
  // No pool can scale: the two ends are the same.
  fixed: boolean;
  // Metered node-hours over the period's hours.
  averageNodes: number;
  minNodes: number;
  maxNodes: number;
}

// The cost of the cluster's configuration over the bill's period, every pool
// at its minimum and every pool at its maximum, against what was billed.
// Node-hours are the only part that scales; storage, node disks and Redis
// are metered as they were and count the same at both ends.
export function billRange(
  { totalCU, hours, groups, nodeHours = 0 }: Statement,
  pools: BillPool[],
): BillRange {
  const periodHours = hours ?? config.TimeConsumption.Default;
  const nodesCU = groups
    .filter(({ id }) => id === 'nodes-cost')
    .flatMap(({ lines }) => lines)
    .reduce((sum, { cu }) => sum + cu, 0);
  const otherCU = totalCU - nodesCU;
  const atNodes = (count: (pool: BillPool) => number) =>
    pools.reduce(
      (sum, pool) => sum + pool.nodeRate * count(pool) * periodHours,
      0,
    ) + otherCU;
  const minCU = atNodes(({ minNodes }) => minNodes);
  const maxCU = atNodes(({ maxNodes }) => maxNodes);
  const tolerance = CHECK_TOLERANCE * minCU;
  const fixed = maxCU - minCU <= tolerance;

  const position: BillPosition =
    Math.abs(totalCU - minCU) <= tolerance
      ? 'at-minimum'
      : totalCU < minCU
        ? 'below'
        : totalCU > maxCU + CHECK_TOLERANCE * maxCU
          ? 'above'
          : 'within';
  return {
    periodHours,
    minCU,
    maxCU,
    billedCU: totalCU,
    position,
    fraction: fixed
      ? 0
      : Math.min(1, Math.max(0, (totalCU - minCU) / (maxCU - minCU))),
    fixed,
    averageNodes: periodHours > 0 ? nodeHours / periodHours : 0,
    minNodes: pools.reduce((sum, { minNodes }) => sum + minNodes, 0),
    maxNodes: pools.reduce((sum, { maxNodes }) => sum + maxNodes, 0),
  };
}

export type BillFigureKey = 'min' | 'billed' | 'max';

export interface BillRangeView {
  fixed: boolean;
  // Fractions of the maximum cost, 0..1, for the track.
  minWidth: number;
  scaleOutWidth: number;
  markerPosition: number;
  figures: {
    key: BillFigureKey;
    id: string;
    label: string;
    value: string;
    detail?: string;
  }[];
  sentence: string;
}

const nodes = (count: number) =>
  `${formatNumber(count, 1)} node${formatNumber(count, 1) === '1' ? '' : 's'}`;

// The range as the answer card shows it: figures in currency at the bill's
// rate, the track, and what it says in a sentence.
export function billRangeView(range: BillRange, rate: number): BillRangeView {
  const { minCU, maxCU, billedCU, position, fraction, fixed } = range;
  const fractionOfMax = (cu: number) => (maxCU > 0 ? cu / maxCU : 0);
  const marker =
    position === 'below'
      ? 0
      : position === 'above'
        ? 1
        : fractionOfMax(Math.min(Math.max(billedCU, minCU), maxCU));

  const lead = `This period ran ${nodes(range.averageNodes)} on average; the pools can run between ${formatNumber(range.minNodes)} and ${formatNumber(range.maxNodes)}.`;
  const where = {
    'at-minimum': 'The bill is at the minimum.',
    within: `The bill landed ${formatPercent(fraction)} of the way from the minimum to the maximum.`,
    below:
      'The bill is below the minimum: the cluster did not run the whole period, or its limits changed during it.',
    above:
      "The bill is above the maximum: the cluster's limits changed during the period.",
  }[position];
  const sentence = fixed
    ? position === 'below' || position === 'above'
      ? `This cluster has a fixed size. ${where}`
      : 'This cluster has a fixed size, so the period costs the same whatever the load.'
    : `${lead} ${where}`;

  return {
    fixed,
    minWidth: fractionOfMax(minCU),
    scaleOutWidth: Math.max(0, marker - fractionOfMax(minCU)),
    markerPosition: marker,
    figures: [
      {
        key: 'min',
        id: 'bill-range-min',
        label: 'Minimum',
        value: formatCurrency(minCU * rate, 'full'),
      },
      {
        key: 'billed',
        id: 'bill-range-billed',
        label: 'Billed',
        value: formatCurrency(billedCU * rate, 'full'),
      },
      {
        key: 'max',
        id: 'bill-range-max',
        label: 'Maximum',
        value: formatCurrency(maxCU * rate, 'full'),
        detail: `${formatNumber(minCU > 0 ? maxCU / minCU : 1, 1)}× minimum`,
      },
    ],
    sentence,
  };
}
