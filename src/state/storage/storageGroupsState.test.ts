import { createStore } from 'jotai';
import { describe, expect, test } from 'vite-plus/test';
import { GiBQuantityState } from './GiBQuantityState';
import { nfsGiBQuantityState } from './nfsGiBQuantityState';
import { snapshotGiBQuantityState } from './snapshotGiBQuantityState';
import { storageCostBreakdownAtom } from '../costState';
import { selectedScenarioAtom } from '../scenarioState';
import { storageGroupSubtotals, storageGroupsAtom } from './storageGroupsState';

describe('storageGroupSubtotals', () => {
  test('groups standard + NFS as application data', () => {
    expect(
      storageGroupSubtotals(10, { standard: 1, nfs: 2, snapshot: 3 }, 4),
    ).toEqual({ total: 10, applicationData: 3, backups: 3, nodeDisks: 4 });
  });
});

describe('storageGroupsAtom', () => {
  test('group subtotals add up to the section total in every scenario', () => {
    const store = createStore();
    store.set(GiBQuantityState, 128);
    store.set(nfsGiBQuantityState, 64);
    store.set(snapshotGiBQuantityState, 96);
    for (const scenario of ['min', 'estimated', 'max'] as const) {
      store.set(selectedScenarioAtom, scenario);
      const { total, applicationData, backups, nodeDisks } =
        store.get(storageGroupsAtom);
      expect(applicationData + backups + nodeDisks).toBeCloseTo(total, 9);
    }
    const breakdown = store.get(storageCostBreakdownAtom);
    expect(store.get(storageGroupsAtom).backups).toBe(breakdown.snapshot);
  });
});
