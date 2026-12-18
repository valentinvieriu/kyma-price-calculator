import { createStore } from 'jotai';
import { describe, expect, test } from 'vite-plus/test';
import { storageItemsState } from './storageItems';
import { storageOf } from '../../test/estimateFixtures';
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
    store.set(
      storageItemsState,
      storageOf({ persistent: [96, 1], nfs: [64], snapshot: [64, 32] }),
    );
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
