import { createStore } from 'jotai';
import { describe, expect, test } from 'vite-plus/test';
import { poolCostsAtom } from '../costState';
import {
  additionalMachineSetupState,
  baseMachineSetupState,
  createMachineSetup,
} from './machineSetupState';
import { poolHeaderView } from './poolHeaderView';

const firstPool = (machine = createMachineSetup('base', 3)) => {
  const store = createStore();
  store.set(baseMachineSetupState, machine);
  store.set(additionalMachineSetupState, []);
  return store.get(poolCostsAtom)[0];
};

describe('poolHeaderView', () => {
  test('summarises a fixed pool without a range', () => {
    const view = poolHeaderView(firstPool(), 'estimated');
    expect(view.machineType).toBe('General Purpose');
    expect(view.summary).toBe('3 nodes · 6 vCPU · 24 GiB RAM · 240 GiB disk');
    expect(view.cost).toMatch(/ CU$/);
    expect(view.range).toBeUndefined();
  });

  test('adds the scale-out limit and cost range for autoscaling pools', () => {
    const pool = firstPool(createMachineSetup('base', 3, 10));
    const view = poolHeaderView(pool, 'max');
    expect(view.summary).toBe(
      '3 nodes · 6 vCPU · 24 GiB RAM · 240 GiB disk · scales to 10 nodes',
    );
    expect(view.cost).toBe(
      `${pool.scenarios.max.compute.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} CU`,
    );
    expect(view.range).toMatch(/^maximum · range [\d.,]+–[\d.,]+ CU$/);
  });

  test('names the active scenario in the range', () => {
    const pool = firstPool(createMachineSetup('base', 3, 10));
    expect(poolHeaderView(pool, 'min').range).toMatch(/^minimum · range /);
    expect(poolHeaderView(pool, 'estimated').range).toMatch(
      /^estimated · range /,
    );
  });
});
