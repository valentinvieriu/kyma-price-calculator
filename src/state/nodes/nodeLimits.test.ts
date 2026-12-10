import { createStore } from 'jotai';
import { describe, expect, test } from 'vite-plus/test';
import {
  additionalMachineSetupState,
  baseMachineSetupState,
  createMachineSetup,
} from './machineSetupState';
import { nodeLimitWarning, nodeLimitWarningAtom } from './nodeLimits';

const pool = (minAutoscaler: number, maxAutoscaler = minAutoscaler) => ({
  minAutoscaler,
  maxAutoscaler,
});

describe('nodeLimitWarning', () => {
  test('is silent within the limit', () => {
    expect(nodeLimitWarning([pool(3, 10), pool(2)], 20)).toBeNull();
  });

  test('is critical when the minimum already exceeds the limit', () => {
    expect(nodeLimitWarning([pool(15), pool(10, 12)], 20)).toEqual({
      design: 'Critical',
      text: 'Your pools add up to 25 nodes, but a cluster runs at most 20 virtual machines across all pools.',
    });
  });

  test('hints when only the maximum exceeds the limit', () => {
    expect(nodeLimitWarning([pool(3, 20), pool(2, 5)], 20)).toEqual({
      design: 'Information',
      text: 'Your pools may scale to 25 nodes together, but a cluster runs at most 20 virtual machines, so the cost at maximum cannot be reached in full.',
    });
  });

  test('reads the pools from state', () => {
    const store = createStore();
    store.set(baseMachineSetupState, createMachineSetup('base', 3));
    expect(store.get(nodeLimitWarningAtom)).toBeNull();
    store.set(additionalMachineSetupState, [createMachineSetup('a', 298)]);
    expect(store.get(nodeLimitWarningAtom)?.design).toBe('Critical');
  });
});
