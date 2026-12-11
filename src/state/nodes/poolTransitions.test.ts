import { describe, expect, test } from 'vite-plus/test';
import config from '../../config.json';
import { createMachineSetup } from './machineSetupState';
import {
  maxToRemember,
  withMachineType,
  withMinNodes,
  withScalingMode,
  withVMSize,
} from './poolTransitions';

const { AutoScalerMax, MachineTypes } = config.nodeConfig;

describe('scaling mode', () => {
  test('fixed size pins the maximum to the minimum', () => {
    const machine = createMachineSetup('a', 3, 10);
    const fixed = withScalingMode(machine, 'fixed', {
      isBase: true,
      previousMax: null,
    });
    expect(fixed).toEqual({ ...machine, autoscaling: false, maxAutoscaler: 3 });
  });

  test('autoscaling restores the remembered maximum', () => {
    const machine = createMachineSetup('a', 3);
    const scaled = withScalingMode(machine, 'autoscaling', {
      isBase: true,
      previousMax: 12,
    });
    expect(scaled.autoscaling).toBe(true);
    expect(scaled.maxAutoscaler).toBe(12);
  });

  test('autoscaling falls back to the default for the base pool', () => {
    const scaled = withScalingMode(
      createMachineSetup('base', 3),
      'autoscaling',
      {
        isBase: true,
        previousMax: null,
      },
    );
    expect(scaled.maxAutoscaler).toBe(AutoScalerMax.Default);
  });

  test('autoscaling falls back to double the minimum for other pools', () => {
    const scaled = (min: number) =>
      withScalingMode(createMachineSetup('a', min), 'autoscaling', {
        isBase: false,
        previousMax: null,
      }).maxAutoscaler;
    expect(scaled(1)).toBe(3); // min + 2 beats 2 × min
    expect(scaled(5)).toBe(10);
  });

  test('the restored maximum stays within [minimum, Max]', () => {
    const ctx = (previousMax: number) => ({ isBase: false, previousMax });
    const machine = createMachineSetup('a', 8);
    expect(withScalingMode(machine, 'autoscaling', ctx(2)).maxAutoscaler).toBe(
      8,
    );
    expect(
      withScalingMode(machine, 'autoscaling', ctx(AutoScalerMax.Max + 50))
        .maxAutoscaler,
    ).toBe(AutoScalerMax.Max);
  });

  test('only a maximum with headroom is worth remembering', () => {
    expect(maxToRemember(createMachineSetup('a', 3, 10), 7)).toBe(10);
    expect(maxToRemember(createMachineSetup('a', 3), 7)).toBe(7);
    expect(maxToRemember(createMachineSetup('a', 3), null)).toBeNull();
  });
});

describe('minimum nodes', () => {
  test('fixed pools move both bounds together', () => {
    const machine = createMachineSetup('a', 3);
    const updated = withMinNodes(machine, 5);
    expect(updated.minAutoscaler).toBe(5);
    expect(updated.maxAutoscaler).toBe(5);
  });

  test('autoscaling pools pull the maximum up, never down', () => {
    const machine = createMachineSetup('a', 3, 10);
    expect(withMinNodes(machine, 12)).toMatchObject({
      minAutoscaler: 12,
      maxAutoscaler: 12,
    });
    expect(withMinNodes(machine, 5)).toMatchObject({
      minAutoscaler: 5,
      maxAutoscaler: 10,
    });
  });

  test('an autoscaling pool without headroom stays autoscaling', () => {
    const machine = { ...createMachineSetup('a', 3), autoscaling: true };
    const updated = withMinNodes(machine, 4);
    expect(updated.autoscaling).toBe(true);
    expect(updated.maxAutoscaler).toBe(4);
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
