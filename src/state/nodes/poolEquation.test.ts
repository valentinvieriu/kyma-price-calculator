import { createStore } from 'jotai';
import { describe, expect, test } from 'vite-plus/test';
import { poolCostsAtom } from '../costState';
import {
  additionalMachineSetupState,
  baseMachineSetupState,
  createMachineSetup,
  MachineSetup,
} from './machineSetupState';
import { poolEquation } from './poolEquation';

const costs = (machine: MachineSetup) => {
  const store = createStore();
  store.set(baseMachineSetupState, machine);
  store.set(additionalMachineSetupState, []);
  return store.get(poolCostsAtom)[0];
};

const values = (terms: { operator?: string; value: string }[]) =>
  terms.map(({ operator, value }) => `${operator ?? ''}${value}`);

describe('poolEquation', () => {
  test('fixed pool: one equation that ends in the header price', () => {
    const pool = costs(createMachineSetup('base', 3));
    const view = poolEquation(pool, 730, 'estimated', 1);
    expect(view.resources).toBe('2 vCPU · 8 GiB RAM · 80 GiB disk (included)');
    expect(view.compute.map((t) => t.label)[0]).toBe('Nodes');
    expect(values(view.compute).slice(0, 3)).toEqual([
      '3',
      '×0,36 CU/h',
      '×730 h',
    ]);
    expect(view.compute.at(-1)?.result).toBe(true);
    expect(view.disk).toBeUndefined();
    expect(view.range).toBeUndefined();
  });

  test('autoscaling pool: the inspected scenario and its own range', () => {
    const pool = costs({
      ...createMachineSetup('base', 1, 4),
      loadPercent: 12,
    });
    const view = poolEquation(pool, 730, 'estimated', 1);
    expect(view.compute[0]).toEqual({
      label: 'Nodes on Average',
      value: '1,36',
    });
    expect(view.range?.options.map((o) => o.detail)).toEqual([
      '1 node',
      '1,36 nodes on average',
      '4 nodes',
    ]);
    expect(view.range?.loadLabel).toBe('Daily peaks · 12 % at maximum');
    expect(poolEquation(pool, 730, 'max', 1).compute[0].label).toBe(
      'Nodes at Maximum',
    );
  });

  test('extra disk is its own equation, billed as storage', () => {
    const pool = costs({
      ...createMachineSetup('base', 2),
      additionalVolumeGib: 64,
    });
    const { disk } = poolEquation(pool, 730, 'estimated', 1);
    expect(disk?.map((t) => t.label)).toContain('Extra Disk Blocks (64 GiB)');
    expect(values(disk ?? []).slice(0, 4)).toEqual([
      '2',
      '×2',
      '×0,02 CU/h',
      '×730 h',
    ]);
    expect(disk?.at(-1)?.result).toBe(true);
  });
});
