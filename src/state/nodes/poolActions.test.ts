import { createStore } from 'jotai';
import { describe, expect, test } from 'vite-plus/test';
import config from '../../config.json';
import {
  additionalMachineSetupState,
  createMachineSetup,
} from './machineSetupState';
import {
  addPoolAtom,
  clonePoolAtom,
  removePoolAtom,
  setPoolZonesAtom,
  updatePoolAtom,
} from './poolActions';

describe('pool actions', () => {
  test('adds a default worker pool with a fresh id', () => {
    const store = createStore();
    store.set(addPoolAtom);
    store.set(addPoolAtom, 'second');
    const pools = store.get(additionalMachineSetupState);
    expect(pools).toHaveLength(2);
    expect(pools[0].id).toBeTruthy();
    expect(pools[0].id).not.toBe(pools[1].id);
    expect(pools[1].id).toBe('second');
    expect(pools[1].minAutoscaler).toBe(
      config.nodeConfig.AutoScalerMin.DefaultWorkerNodes,
    );
    expect(pools[1].autoscaling).toBe(false);
    expect(pools[1].haZones).toBe(false);
  });

  test('updates only the pool with the matching id', () => {
    const store = createStore();
    store.set(additionalMachineSetupState, [
      createMachineSetup('a', 1),
      createMachineSetup('b', 1),
    ]);
    store.set(updatePoolAtom, {
      ...createMachineSetup('b', 1),
      minAutoscaler: 4,
    });
    const [a, b] = store.get(additionalMachineSetupState);
    expect(a.minAutoscaler).toBe(1);
    expect(b.minAutoscaler).toBe(4);
  });

  test('removes the pool with the matching id', () => {
    const store = createStore();
    store.set(additionalMachineSetupState, [
      createMachineSetup('a', 1),
      createMachineSetup('b', 1),
    ]);
    store.set(removePoolAtom, 'a');
    expect(store.get(additionalMachineSetupState).map((m) => m.id)).toEqual([
      'b',
    ]);
    store.set(removePoolAtom, 'unknown');
    expect(store.get(additionalMachineSetupState)).toHaveLength(1);
  });

  test('clones a pool right after its source under a new id', () => {
    const store = createStore();
    const a = { ...createMachineSetup('a', 4), haZones: false };
    const b = createMachineSetup('b', 1);
    store.set(additionalMachineSetupState, [a, b]);
    store.set(clonePoolAtom, { source: a, id: 'a2' });
    expect(store.get(additionalMachineSetupState)).toEqual([
      a,
      { ...a, id: 'a2' },
      b,
    ]);
  });

  test('a stale zone selection cannot overwrite a replaced or edited pool', () => {
    const store = createStore();
    store.set(addPoolAtom, 'worker');
    const [original] = store.get(additionalMachineSetupState);
    const edited = { ...original, loadPercent: 30 };
    store.set(updatePoolAtom, edited);
    store.set(setPoolZonesAtom, original, true);
    expect(store.get(additionalMachineSetupState)).toEqual([edited]);
  });

  test('clones the base pool as the first additional pool', () => {
    const store = createStore();
    const b = createMachineSetup('b', 1);
    store.set(additionalMachineSetupState, [b]);
    const base = { ...createMachineSetup('base', 3), minAutoscaler: 5 };
    store.set(clonePoolAtom, { source: base, id: 'copy' });
    expect(store.get(additionalMachineSetupState)).toEqual([
      { ...base, id: 'copy', haZones: true },
      b,
    ]);
  });
});
