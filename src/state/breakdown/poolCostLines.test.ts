import { createStore } from 'jotai';
import { describe, expect, test } from 'vite-plus/test';
import { poolCostsAtom } from '../costState';
import {
  additionalMachineSetupState,
  baseMachineSetupState,
  createMachineSetup,
  MachineSetup,
} from '../nodes/machineSetupState';
import { poolCostLineGroups } from './costLines';

const costs = (machine: MachineSetup) => {
  const store = createStore();
  store.set(baseMachineSetupState, machine);
  store.set(additionalMachineSetupState, []);
  return store.get(poolCostsAtom)[0];
};

describe('poolCostLineGroups', () => {
  test('fixed pool: a single compute line', () => {
    const groups = poolCostLineGroups(
      costs(createMachineSetup('base', 3)),
      730,
      'estimated',
    );
    expect(groups).toHaveLength(1);
    expect(groups[0].lines).toHaveLength(1);
  });

  test('autoscaling pool: scale-out flows beside the minimum', () => {
    const pool = costs({
      ...createMachineSetup('base', 1, 4),
      loadPercent: 12,
    });
    const groups = poolCostLineGroups(pool, 730, 'estimated');
    const compute = groups[0].lines;
    expect(compute).toHaveLength(2);
    expect(compute[1].scaleOut).toBe(true);
    const total = groups
      .flatMap((g) => g.lines)
      .reduce((sum, line) => sum + line.cu, 0);
    expect(total).toBeCloseTo(
      pool.scenarios.estimated.compute + pool.scenarios.estimated.volume,
    );
  });
});
