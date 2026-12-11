import { createStore } from 'jotai';
import { describe, expect, test } from 'vite-plus/test';
import { poolCostsAtom } from '../costState';
import {
  additionalMachineSetupState,
  baseMachineSetupState,
  createMachineSetup,
  MachineSetup,
} from './machineSetupState';
import { poolFormula } from './poolFormula';

const costs = (machine: MachineSetup) => {
  const store = createStore();
  store.set(baseMachineSetupState, machine);
  store.set(additionalMachineSetupState, []);
  return store.get(poolCostsAtom)[0];
};

describe('poolFormula', () => {
  test('fixed pool: node resources and a single Nodes row', () => {
    const pool = costs(createMachineSetup('base', 3));
    const lines = poolFormula(pool, 730, 'estimated');
    expect(lines).toEqual([
      {
        label: 'Each node',
        expression: '2 vCPU · 8 GiB RAM · 80 GiB disk (included)',
      },
      {
        label: 'Nodes',
        expression: '3 nodes × 0,36 CU/h × 730 h',
        result: pool.scenarios.min.compute,
      },
    ]);
  });

  test('autoscaling pool: minimum, maximum and estimated rows', () => {
    // Daily peaks: the share the default load profile used to be.
    const pool = costs({
      ...createMachineSetup('base', 1, 4),
      loadPercent: 12,
    });
    const lines = poolFormula(pool, 730, 'estimated');
    expect(lines.map((l) => l.label)).toEqual([
      'Each node',
      'Minimum',
      'Maximum',
      'Estimated',
    ]);
    const [, min, max, estimated] = lines;
    expect(min).toEqual({
      label: 'Minimum',
      expression: '1 node × 0,36 CU/h × 730 h',
      result: pool.scenarios.min.compute,
      note: 'if load never scales it out',
    });
    expect(max).toMatchObject({
      expression: '4 nodes × 0,36 CU/h × 730 h',
      result: pool.scenarios.max.compute,
      note: 'if load keeps it fully scaled',
    });
    // 12 % at maximum: 1 + 3 × 0.12 = 1.36 nodes on average.
    expect(estimated).toEqual({
      label: 'Estimated',
      expression: '1,36 nodes on average × 0,36 CU/h × 730 h',
      result: pool.scenarios.estimated.compute,
      note: 'Daily peaks: 12 % of the time at maximum',
    });
  });

  test('an average that is a whole number is singular at one', () => {
    const pool = costs({ ...createMachineSetup('base', 1, 2), loadPercent: 0 });
    const estimated = poolFormula(pool, 730, 'estimated').at(-1);
    expect(estimated?.expression).toMatch(/^1 node on average ×/);
  });

  test('a custom load share is described by its percentage', () => {
    const machine = { ...createMachineSetup('base', 1, 4), loadPercent: 20 };
    const lines = poolFormula(costs(machine), 730, 'estimated');
    expect(lines[3].note).toBe('20 % of the time at maximum');
  });

  test('extra disk row bills whole blocks at the active node count', () => {
    const fixed = costs({
      ...createMachineSetup('base', 3),
      additionalVolumeGib: 40,
    });
    const fixedDisk = poolFormula(fixed, 730, 'estimated').at(-1);
    expect(fixedDisk).toEqual({
      label: 'Extra disk',
      expression: '3 nodes × 2 blocks (64 GiB) × 0,02 CU/h × 730 h',
      result: fixed.scenarios.estimated.volume,
      note: 'billed as storage',
    });

    const scaling = costs({
      ...createMachineSetup('base', 1, 4),
      loadPercent: 12,
      additionalVolumeGib: 32,
    });
    const atMax = poolFormula(scaling, 730, 'max').at(-1);
    expect(atMax).toEqual({
      label: 'Extra disk',
      expression: '4 nodes × 1 block (32 GiB) × 0,02 CU/h × 730 h',
      result: scaling.scenarios.max.volume,
      note: 'billed as storage, at maximum node count',
    });
    const estimated = poolFormula(scaling, 730, 'estimated').at(-1);
    expect(estimated?.expression).toMatch(/^1,36 nodes × 1 block/);
  });

  test('no extra disk row without extra disk', () => {
    const lines = poolFormula(costs(createMachineSetup('base', 3)), 730, 'min');
    expect(lines.some((l) => l.label === 'Extra disk')).toBe(false);
  });
});
