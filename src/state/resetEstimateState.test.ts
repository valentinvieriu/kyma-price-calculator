import { createStore } from 'jotai';
import { describe, expect, test } from 'vite-plus/test';
import { EMPTY_STORAGE, storageItemsState } from './storage/storageItems';
import { storageOf } from '../test/estimateFixtures';
import { timeConsumptionState } from './additionalConfig/timeConsumptionState';
import { configSnapshotAtom, DEFAULT_SNAPSHOT } from './configSnapshot';
import {
  canUndoResetAtom,
  dismissResetUndoAtom,
  resetEstimateAtom,
  undoResetEstimateAtom,
} from './resetEstimateState';
import { selectedScenarioAtom } from './scenarioState';
import {
  hasNetworkPreviewAtom,
  networkPreviewAtom,
  previewNetworkAtom,
} from './architecture';

describe('resetEstimateAtom', () => {
  test('restores the default configuration and the estimated scenario', () => {
    const store = createStore();
    store.set(storageItemsState, storageOf({ persistent: [256] }));
    store.set(timeConsumptionState, 24);
    store.set(selectedScenarioAtom, 'max');

    store.set(resetEstimateAtom);

    expect(store.get(storageItemsState)).toEqual(EMPTY_STORAGE);
    expect(store.get(timeConsumptionState)).toBe(
      DEFAULT_SNAPSHOT.hoursPerMonth,
    );
    expect(store.get(selectedScenarioAtom)).toBe('estimated');
    expect(store.get(configSnapshotAtom).storage).toEqual(
      DEFAULT_SNAPSHOT.storage,
    );
  });
});

describe('undoing a reset', () => {
  test('reset and undo restore free services and their individual counts', () => {
    const store = createStore();
    store.set(previewNetworkAtom, 'waf', true);
    store.set(previewNetworkAtom, 'waf', 4);
    store.set(previewNetworkAtom, 'peering', true);
    store.set(previewNetworkAtom, 'peering', 10);
    expect(store.get(configSnapshotAtom)).toEqual(DEFAULT_SNAPSHOT);

    store.set(resetEstimateAtom);
    expect(store.get(hasNetworkPreviewAtom)).toBe(false);
    expect(store.get(networkPreviewAtom).waf.count).toBe(1);
    expect(store.get(networkPreviewAtom).peering.count).toBe(1);
    expect(store.get(canUndoResetAtom)).toBe(true);
    store.set(undoResetEstimateAtom);
    expect(store.get(networkPreviewAtom)).toEqual({
      waf: { enabled: true, count: 4 },
      peering: { enabled: true, count: 10 },
    });

    store.set(resetEstimateAtom);
    store.set(previewNetworkAtom, 'peering', true);
    expect(store.get(canUndoResetAtom)).toBe(false);
    store.set(previewNetworkAtom, 'peering', 3);
    store.set(previewNetworkAtom, 'peering', false);
    expect(store.get(canUndoResetAtom)).toBe(false);
    store.set(resetEstimateAtom);
    expect(store.get(networkPreviewAtom).peering.count).toBe(1);
  });

  const customise = () => {
    const store = createStore();
    store.set(storageItemsState, storageOf({ persistent: [256] }));
    store.set(timeConsumptionState, 24);
    store.set(selectedScenarioAtom, 'max');
    return store;
  };

  test('offers nothing to undo before any reset', () => {
    const store = customise();

    expect(store.get(canUndoResetAtom)).toBe(false);
  });

  test('restores the configuration and scenario from before the reset', () => {
    const store = customise();
    const base = DEFAULT_SNAPSHOT.pools[0];
    store.set(configSnapshotAtom, {
      ...store.get(configSnapshotAtom),
      pools: [base, { ...base, haZones: false }, { ...base, haZones: true }],
    });
    const before = store.get(configSnapshotAtom);

    store.set(resetEstimateAtom);
    expect(store.get(canUndoResetAtom)).toBe(true);
    expect(store.get(storageItemsState)).toEqual(EMPTY_STORAGE);

    store.set(undoResetEstimateAtom);

    expect(store.get(configSnapshotAtom)).toEqual(before);
    expect(store.get(selectedScenarioAtom)).toBe('max');
    expect(store.get(canUndoResetAtom)).toBe(false);
  });

  test('restores additional pools', () => {
    const store = customise();
    const before = store.get(configSnapshotAtom);
    store.set(configSnapshotAtom, {
      ...before,
      pools: [
        ...before.pools,
        {
          ...before.pools[0],
          machineType: 'General Purpose',
          nodes: 2,
          maxNodes: 2,
        },
      ],
    });
    const withPool = store.get(configSnapshotAtom);

    store.set(resetEstimateAtom);
    expect(store.get(configSnapshotAtom).pools).toHaveLength(1);
    store.set(undoResetEstimateAtom);

    expect(store.get(configSnapshotAtom).pools).toHaveLength(
      withPool.pools.length,
    );
  });

  test('offers no undo when already at the defaults', () => {
    const store = createStore();

    store.set(resetEstimateAtom);

    expect(store.get(canUndoResetAtom)).toBe(false);
  });

  test('a second reset at the defaults forgets the earlier backup', () => {
    const store = customise();

    store.set(resetEstimateAtom);
    store.set(resetEstimateAtom);
    store.set(undoResetEstimateAtom);

    expect(store.get(storageItemsState)).toEqual(EMPTY_STORAGE);
  });

  test('withdraws the offer once the user edits the configuration', () => {
    const store = customise();

    store.set(resetEstimateAtom);
    store.set(storageItemsState, storageOf({ persistent: [512] }));

    expect(store.get(canUndoResetAtom)).toBe(false);
  });

  test('withdraws the offer when dismissed', () => {
    const store = customise();

    store.set(resetEstimateAtom);
    store.set(dismissResetUndoAtom);

    expect(store.get(canUndoResetAtom)).toBe(false);
  });
});
