import { describe, expect, test } from 'vite-plus/test';
import { poolResources } from '../../calculatorFunctions/resources/calculateResources';
import { createMachineSetup } from './machineSetupState';
import {
  nodeDiskText,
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

  test('per-node totals use the requested extra disk even when billing rounds up', () => {
    const machine = createMachineSetup('a', 3);
    expect(nodeDiskText(machine)).toEqual({
      included: '80 GiB',
      note: 'No extra charge',
      total: '80 GiB per node',
    });
    expect(nodeDiskText({ ...machine, additionalVolumeGib: 64 })).toMatchObject(
      {
        note: '+ 80 GiB included',
        total: '144 GiB per node',
      },
    );
    expect(nodeDiskText({ ...machine, additionalVolumeGib: 33 })).toMatchObject(
      {
        note: 'Billed as 64 GiB (2 blocks)',
        total: '113 GiB per node',
      },
    );
  });
});
