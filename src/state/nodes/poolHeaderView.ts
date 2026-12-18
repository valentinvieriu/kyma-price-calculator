import { poolResources } from '../../calculatorFunctions/resources/calculateResources';
import {
  type CostPrecision,
  formatCUValue,
  formatCU,
} from '../../utils/format';
import { CostScenario, PoolCosts } from '../costState';
import { canScaleOut } from './machineSetupState';
import { resourceSummary } from './poolResourceText';
import { SCENARIO_NAMES } from './scenarioNames';

export interface PoolHeaderView {
  machineType: string;
  // e.g. "3 nodes · 6 vCPU · 24 GiB RAM · 360 GiB disk · scales to 10 nodes"
  summary: string;
  // The active scenario's compute cost.
  cost: string;
  // Only for pools that can scale, e.g. "estimated · range 10–20 CU".
  range?: string;
}

// The texts a pool's collapsed header shows.
export function poolHeaderView(
  pool: PoolCosts,
  scenario: CostScenario,
  precision?: CostPrecision,
): PoolHeaderView {
  const { machine, scenarios } = pool;
  const canScale = canScaleOut(machine);
  return {
    machineType: machine.machineType.value,
    summary: `${resourceSummary(poolResources(machine))}${
      canScale ? ` · scales to ${machine.maxAutoscaler} nodes` : ''
    }`,
    cost: formatCU(scenarios[scenario].compute, precision),
    range: canScale
      ? `${SCENARIO_NAMES[scenario]} · range ${formatCUValue(scenarios.min.compute, precision)}–${formatCU(scenarios.max.compute, precision)}`
      : undefined,
  };
}
