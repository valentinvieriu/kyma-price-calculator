import { describe, expect, test } from 'vite-plus/test';
import { poolResources } from '../../calculatorFunctions/resources/calculateResources';
import { createMachineSetup } from './machineSetupState';
import {
  includedDiskGib,
  nodeResourcesLine,
  resourceSummary,
} from './poolResourceText';

describe('pool resource text', () => {
  test('summarises a pool on one line', () => {
    const machine = createMachineSetup('a', 3);
    expect(resourceSummary(poolResources(machine))).toBe(
      '3 nodes · 6 vCPU · 24 GiB RAM · 240 GiB disk',
    );
    expect(resourceSummary(poolResources(createMachineSetup('a', 1)))).toMatch(
      /^1 node · /,
    );
  });

  test('describes what each node provides', () => {
    expect(nodeResourcesLine(createMachineSetup('a', 3))).toEqual({
      label: 'Each node',
      expression: '2 vCPU · 8 GiB RAM · 80 GiB disk (included)',
    });
    expect(
      nodeResourcesLine({
        ...createMachineSetup('a', 3),
        additionalVolumeGib: 64,
      }).expression,
    ).toBe(
      '2 vCPU · 8 GiB RAM · 144 GiB disk (80 GiB included + 64 GiB extra)',
    );
  });

  test('exposes the included disk', () => {
    expect(includedDiskGib(createMachineSetup('a', 3))).toBe(80);
  });
});
