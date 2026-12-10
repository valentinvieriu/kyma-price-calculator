import { createStore } from 'jotai';
import { describe, expect, test } from 'vite-plus/test';
import { GiBQuantityState } from './storage/GiBQuantityState';
import { timeConsumptionState } from './additionalConfig/timeConsumptionState';
import { configSnapshotAtom, DEFAULT_SNAPSHOT } from './configSnapshot';
import { resetEstimateAtom } from './resetEstimateState';
import { selectedScenarioAtom } from './scenarioState';

describe('resetEstimateAtom', () => {
  test('restores the default configuration and the estimated scenario', () => {
    const store = createStore();
    store.set(GiBQuantityState, 256);
    store.set(timeConsumptionState, 24);
    store.set(selectedScenarioAtom, 'max');

    store.set(resetEstimateAtom);

    expect(store.get(GiBQuantityState)).toBe(
      DEFAULT_SNAPSHOT.storage.standardGib,
    );
    expect(store.get(timeConsumptionState)).toBe(
      DEFAULT_SNAPSHOT.hoursPerMonth,
    );
    expect(store.get(selectedScenarioAtom)).toBe('estimated');
    expect(store.get(configSnapshotAtom).storage).toEqual(
      DEFAULT_SNAPSHOT.storage,
    );
  });
});
