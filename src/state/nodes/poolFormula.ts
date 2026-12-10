import {
  nodeHourlyRate,
  NODE_VOLUME_BLOCK_HOURLY_RATE,
} from '../../calculatorFunctions/rates';
import {
  STORAGE_BLOCK_SIZE_GIB,
  toBillableBlocks,
} from '../../calculatorFunctions/storageCosts/storageBlocks';
import { formatCount, formatNumber, plural } from '../../utils/format';
import { CostScenario, PoolCosts } from '../costState';
import { FormulaLine } from './formulaLine';
import { loadProfile, loadProfileLabel } from './loadProfiles';
import { canScaleOut } from './machineSetupState';
import { nodeResourcesLine } from './poolResourceText';
import { SCENARIO_NAMES } from './scenarioNames';

// "3 nodes", or "4,5 nodes" for an averaged count.
const nodesAt = (count: number) =>
  Number.isInteger(count)
    ? plural(count, 'node')
    : `${formatCount(count)} nodes`;

// How a pool's compute and extra-disk costs are derived, one row per figure.
export function poolFormula(
  pool: PoolCosts,
  hours: number,
  scenario: CostScenario,
): FormulaLine[] {
  const { machine, scenarios } = pool;
  const active = scenarios[scenario];
  const percent = machine.loadPercent;
  const canScale = canScaleOut(machine);
  const rate = nodeHourlyRate(
    machine.VMSize.computeUnits,
    machine.machineType.multiple,
  );
  const extraBlocks = toBillableBlocks(machine.additionalVolumeGib);
  const nodes = plural(machine.minAutoscaler, 'node');
  const nodesLine = (count: string) =>
    `${count} × ${formatNumber(rate)} CU/h × ${hours} h`;

  const lines: FormulaLine[] = [nodeResourcesLine(machine)];
  if (!canScale) {
    lines.push({
      label: 'Nodes',
      expression: nodesLine(nodes),
      result: scenarios.min.compute,
    });
  } else {
    lines.push(
      {
        label: 'Minimum',
        expression: nodesLine(nodes),
        result: scenarios.min.compute,
        note: 'if load never scales it out',
      },
      {
        label: 'Maximum',
        expression: nodesLine(plural(machine.maxAutoscaler, 'node')),
        result: scenarios.max.compute,
        note: 'if load keeps it fully scaled',
      },
      {
        label: 'Estimated',
        expression: nodesLine(
          `${formatCount(scenarios.estimated.nodes)} nodes on average`,
        ),
        result: scenarios.estimated.compute,
        note: loadProfile(percent)
          ? `${loadProfileLabel(percent)}: ${percent} % of the time at maximum`
          : `${percent} % of the time at maximum`,
      },
    );
  }
  if (extraBlocks > 0) {
    lines.push({
      label: 'Extra disk',
      expression: `${nodesAt(active.nodes)} × ${plural(extraBlocks, 'block')} (${extraBlocks * STORAGE_BLOCK_SIZE_GIB} GiB) × ${formatNumber(NODE_VOLUME_BLOCK_HOURLY_RATE)} CU/h × ${hours} h`,
      result: active.volume,
      note: canScale
        ? `billed as storage, at ${SCENARIO_NAMES[scenario]} node count`
        : 'billed as storage',
    });
  }
  return lines;
}
