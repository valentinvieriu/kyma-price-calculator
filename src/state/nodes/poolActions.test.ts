import { createStore } from 'jotai';
import { describe, expect, test } from 'vite-plus/test';
import config from '../../config.json';
import {
  additionalMachineSetupState,
  createMachineSetup,
} from './machineSetupState';
import { addPoolAtom, removePoolAtom, updatePoolAtom } from './poolActions';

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
});
