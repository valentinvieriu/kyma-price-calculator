import {
  nodeHourlyRate,
  NODE_VOLUME_BLOCK_HOURLY_RATE,
} from '../../calculatorFunctions/rates';
import {
  STORAGE_BLOCK_SIZE_GIB,
  toBillableBlocks,
} from '../../calculatorFunctions/storageCosts/storageBlocks';
import { describeBillingPeriod } from '../../utils/billingPeriod';
import {
  type CostPrecision,
  formatCount,
  formatCU,
  formatCurrency,
  formatNumber,
  plural,
} from '../../utils/format';
import type { CalculationRow } from '../breakdown/calculationView';
import {
  buildCostRangeView,
  type CostRangeView,
} from '../breakdown/scenarioOptions';
import type { CostScenario, PoolCosts } from '../costState';
import { loadProfile, loadProfileLabel } from './loadProfiles';
import { canScaleOut } from './machineSetupState';
import { nodeResourcesLine } from './poolResourceText';

// "3 nodes", or "4,5 nodes" for an averaged count.
const nodesAt = (count: number) =>
  Number.isInteger(count)
    ? plural(count, 'node')
    : `${formatCount(count)} nodes`;

const NODES_LABEL: Record<CostScenario, string> = {
  min: 'Nodes at Minimum',
  estimated: 'Nodes on Average',
  max: 'Nodes at Maximum',
};

export interface PoolEquationView {
  // What each node provides, e.g. "2 vCPU · 8 GiB RAM · 80 GiB disk (included)".
  resources: string;
  // Nodes × CU per node-hour × hours = usage × price per CU = cost, the same
  // shape as the summary's equation so the two answers read alike.
  compute: CalculationRow[];
  // Extra disk is billed as storage, so it stops at its usage.
  disk?: CalculationRow[];
  // Autoscaling pools only: the pool's own minimum, estimate and maximum.
  range?: CostRangeView;
}

// How a pool's price in its header is reached, for the inspected scenario.
export function poolEquation(
  pool: PoolCosts,
  hours: number,
  scenario: CostScenario,
  rate: number,
  precision?: CostPrecision,
): PoolEquationView {
  const { machine, scenarios } = pool;
  const canScale = canScaleOut(machine);
  const active = scenarios[canScale ? scenario : 'min'];
  const period = describeBillingPeriod(hours);
  const nodeRate = nodeHourlyRate(
    machine.VMSize.computeUnits,
    machine.machineType.multiple,
  );
  const hoursTerm: CalculationRow = {
    operator: '×',
    label: period.hoursRowLabel,
    value: `${hours} h`,
  };
  const nodesTerm: CalculationRow = {
    label: canScale ? NODES_LABEL[scenario] : 'Nodes',
    value: formatCount(active.nodes),
  };

  const compute: CalculationRow[] = [
    nodesTerm,
    {
      operator: '×',
      label: 'CU per Node-Hour',
      value: `${formatNumber(nodeRate)} CU/h`,
    },
    hoursTerm,
    {
      operator: '=',
      label: period.usageRowLabel,
      value: formatCU(active.compute, 'full'),
    },
    {
      operator: '×',
      label: 'Price per CU',
      value: `${formatCurrency(rate, 'full')}/CU`,
    },
    {
      operator: '=',
      label: period.costRowLabel,
      value: formatCurrency(active.compute * rate, 'full'),
      result: true,
    },
  ];

  const blocks = toBillableBlocks(machine.additionalVolumeGib);
  const disk: CalculationRow[] | undefined =
    blocks > 0
      ? [
          nodesTerm,
          {
            operator: '×',
            label: `Extra Disk Blocks (${blocks * STORAGE_BLOCK_SIZE_GIB} GiB)`,
            value: formatCount(blocks),
          },
          {
            operator: '×',
            label: 'CU per Block-Hour',
            value: `${formatNumber(NODE_VOLUME_BLOCK_HOURLY_RATE)} CU/h`,
          },
          hoursTerm,
          {
            operator: '=',
            label: 'Storage Usage',
            value: formatCU(active.volume, 'full'),
            result: true,
          },
        ]
      : undefined;

  let range: CostRangeView | undefined;
  if (canScale) {
    const percent = machine.loadPercent;
    const cost = (key: CostScenario) => ({
      CU: scenarios[key].compute,
      CC: scenarios[key].compute * rate,
    });
    const view = buildCostRangeView(
      { min: cost('min'), estimated: cost('estimated'), max: cost('max') },
      scenario,
      true,
      loadProfile(percent)
        ? `${loadProfileLabel(percent)} · ${percent} % at maximum`
        : loadProfileLabel(percent),
      precision,
    );
    // Node counts tell how the pool moves; the factor over the minimum is
    // already visible on the track.
    const detail: Record<CostScenario, string> = {
      min: nodesAt(scenarios.min.nodes),
      estimated: `${nodesAt(scenarios.estimated.nodes)} on average`,
      max: nodesAt(scenarios.max.nodes),
    };
    range = {
      ...view,
      options: view.options.map((option) => ({
        ...option,
        detail: detail[option.key],
      })),
    };
  }

  return {
    resources: nodeResourcesLine(machine).expression,
    compute,
    disk,
    range,
  };
}
