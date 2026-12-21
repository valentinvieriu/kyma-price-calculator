import { describe, expect, test } from 'vite-plus/test';
import config from '../../config.json';
import { createMachineSetup } from './machineSetupState';
import {
  withAvailabilityZones,
  withMachineType,
  withMaxNodes,
  withMinNodes,
  withVMSize,
} from './poolTransitions';

const { MachineTypes } = config.nodeConfig;

describe('node range', () => {
  test('placement changes only raise limits that need to move', () => {
    const base = createMachineSetup('base', 3, 10);
    expect(withMinNodes(base, 2, true)).toBe(base);
    const fixed = { ...createMachineSetup('a', 1), haZones: false };
    expect(withMinNodes(fixed, 0)).toMatchObject({
      minAutoscaler: 0,
      maxAutoscaler: 1,
      autoscaling: true,
    });
    expect(withAvailabilityZones(fixed, true)).toMatchObject({
      minAutoscaler: 3,
      maxAutoscaler: 3,
      autoscaling: false,
    });
    const scaled = {
      ...fixed,
      minAutoscaler: 0,
      maxAutoscaler: 6,
      loadPercent: 30,
      autoscaling: true,
    };
    const ha = withAvailabilityZones(scaled, true);
    expect(ha).toEqual({ ...scaled, minAutoscaler: 3, haZones: true });
    expect(withMinNodes(ha, 2)).toEqual(ha);
    expect(withAvailabilityZones(ha, false)).toEqual({
      ...scaled,
      minAutoscaler: 3,
    });
    expect(withMinNodes(fixed, 5).haZones).toBe(false);
  });

  test('changing a fixed count moves both bounds up or down', () => {
    const machine = createMachineSetup('a', 3);
    const larger = withMinNodes(machine, 5);
    expect(larger).toEqual(createMachineSetup('a', 5));
    expect(withMinNodes(larger, 3)).toEqual(machine);
  });

  test('the maximum opens and closes a range without losing the load', () => {
    const machine = { ...createMachineSetup('a', 3), loadPercent: 25 };
    const scaled = withMaxNodes(machine, 5);
    expect(scaled).toEqual({ ...machine, maxAutoscaler: 5, autoscaling: true });
    expect(withMaxNodes(scaled, 3)).toEqual(machine);
    expect(withMaxNodes(scaled, 2)).toEqual(machine);
  });

  test('the minimum can move within a range or close it', () => {
    const machine = createMachineSetup('a', 3, 10);
    expect(withMinNodes(machine, 5)).toEqual(createMachineSetup('a', 5, 10));
    expect(withMinNodes(machine, 10)).toEqual(createMachineSetup('a', 10));
    expect(withMinNodes(machine, 12)).toEqual(createMachineSetup('a', 12));
  });

  test('a shared pool with equal limits behaves as fixed even with the legacy flag on', () => {
    const machine = { ...createMachineSetup('a', 4), autoscaling: true };
    expect(withMinNodes(machine, 3)).toEqual(createMachineSetup('a', 3));
    expect(withMaxNodes(machine, 5)).toEqual(createMachineSetup('a', 4, 5));
  });
});

describe('machine type and VM size', () => {
  test('changing the machine type resets the VM size to its first', () => {
    const machine = createMachineSetup('a', 1);
    const next = MachineTypes[1];
    const updated = withMachineType(
      { ...machine, VMSize: machine.machineType.VMSizeOptions[2] },
      next.value,
    );
    expect(updated.machineType).toBe(next);
    expect(updated.VMSize).toBe(next.VMSizeOptions[0]);
  });

  test('unknown machine types and sizes change nothing', () => {
    const machine = createMachineSetup('a', 1);
    expect(withMachineType(machine, 'nope')).toBe(machine);
    expect(withMachineType(machine, undefined)).toBe(machine);
    expect(withVMSize(machine, 'nope')).toBe(machine);
  });

  test('picks a VM size of the current machine type', () => {
    const machine = createMachineSetup('a', 1);
    const size = machine.machineType.VMSizeOptions[1];
    expect(withVMSize(machine, size.value).VMSize).toBe(size);
  });
});
