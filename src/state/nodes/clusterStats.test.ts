import { describe, expect, test } from 'vite-plus/test';
import { clusterStats } from './clusterStats';
import { createMachineSetup } from './machineSetupState';

describe('clusterStats', () => {
  test('fixed pools show plain totals', () => {
    const stats = clusterStats(
      [createMachineSetup('a', 3), createMachineSetup('b', 2)],
      5,
      300,
    );
    expect(stats).toEqual([
      { label: 'Nodes', value: '5', detail: 'of 300 max', critical: false },
      { label: 'vCPU', value: '10', detail: undefined },
      { label: 'RAM', value: '40 GiB', detail: undefined },
      { label: 'Disk', value: '400 GiB', detail: 'included with the nodes' },
    ]);
  });

  test('autoscaling pools show ranges and the estimate', () => {
    const stats = clusterStats(
      [createMachineSetup('a', 3, 10), createMachineSetup('b', 2)],
      5.5,
      300,
    );
    expect(stats[0]).toMatchObject({
      value: '5–12',
      detail: '5,50 estimated · of 300 max',
    });
    expect(stats[1].detail).toBe('up to 24 at maximum');
    expect(stats[2].detail).toBe('up to 96 GiB at maximum');
    expect(stats[3].detail).toBe('up to 960 GiB at maximum');
  });

  test('flags a cluster whose minimum exceeds the node limit', () => {
    const [nodes] = clusterStats([createMachineSetup('a', 5)], 5, 4);
    expect(nodes.critical).toBe(true);
  });

  test('reports extra disk when nothing scales', () => {
    const machine = { ...createMachineSetup('a', 2), additionalVolumeGib: 64 };
    const disk = clusterStats([machine], 2, 300)[3];
    expect(disk.value).toBe('288 GiB');
    expect(disk.detail).toBe('incl. 128 GiB extra');
  });
});
