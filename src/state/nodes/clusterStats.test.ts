import { describe, expect, test } from 'vite-plus/test';
import { categoryShade } from '../breakdown/categoryColors';
import { EXTRA_DISK_COLOR, poolStep } from '../breakdown/costLines';
import { clusterLegend, clusterStats, poolColor } from './clusterStats';
import { createMachineSetup } from './machineSetupState';

describe('clusterStats', () => {
  test('fixed pools show plain totals', () => {
    const stats = clusterStats(
      [createMachineSetup('a', 3), createMachineSetup('b', 2)],
      [3, 2],
      300,
    );
    expect(stats.map(({ value, detail }) => [value, detail])).toEqual([
      ['5', undefined],
      ['10', undefined],
      ['40', undefined],
      ['400', 'included with the nodes'],
    ]);
    // Nothing can scale, so the pools fill the bar.
    expect(stats[0].parts?.map(({ share }) => share)).toEqual([0.6, 0.4]);
  });

  test('every tile shows the scenario value against the same range', () => {
    const stats = clusterStats(
      [createMachineSetup('a', 3, 10), createMachineSetup('b', 2)],
      [4, 2],
      300,
    );
    expect(stats.map(({ value }) => value)).toEqual(['6', '12', '48', '480']);
    expect(stats.map(({ detail }) => detail)).toEqual([
      'min 5 · max 12',
      'min 10 · max 24',
      'min 40 · max 96',
      'min 400 · max 960',
    ]);
    // Each pool's nodes as a part of the 12 at most; the rest is headroom.
    expect(stats[0].parts).toEqual([
      { label: 'Base Pool', color: poolColor(0, 2), share: 4 / 12 },
      { label: 'Additional Pool 1', color: poolColor(1, 2), share: 2 / 12 },
    ]);
  });

  test('a single pool has no split to draw', () => {
    const [nodes] = clusterStats([createMachineSetup('a', 3, 10)], [10], 300);
    expect(nodes).toMatchObject({ value: '10', parts: undefined });
  });

  test('the legend names each pool colour with its nodes', () => {
    expect(clusterLegend([4, 1])).toEqual([
      { label: 'Base Pool', color: poolColor(0, 2), detail: '4 nodes' },
      { label: 'Additional Pool 1', color: poolColor(1, 2), detail: '1 node' },
    ]);
  });

  test('the disk bar uses storage shades for included and extra disk', () => {
    const extra = { ...createMachineSetup('b', 1), additionalVolumeGib: 100 };
    const disk = clusterStats(
      [createMachineSetup('a', 3), extra],
      [3, 1],
      300,
    )[3];
    const included = categoryShade('storage', poolStep(0, 4));
    // 3 × 80 and 1 × 80 included, plus 100 extra, of 420.
    expect(disk.parts).toEqual([
      { label: 'Base Pool Included Disk', color: included, share: 240 / 420 },
      {
        label: 'Additional Pool 1 Included Disk',
        color: included,
        share: 80 / 420,
      },
      {
        label: 'Additional Pool 1 Extra Node Disk',
        color: EXTRA_DISK_COLOR,
        share: 100 / 420,
      },
    ]);
    expect(
      clusterLegend([3, 1], { includedGib: 320, extraGib: 100 }).slice(2),
    ).toEqual([
      {
        label: 'Included Disk',
        color: included,
        detail: '320 GiB, in the node price',
      },
      {
        label: 'Extra Node Disk',
        color: EXTRA_DISK_COLOR,
        detail: '100 GiB, billed as storage',
      },
    ]);
  });

  test('flags a cluster whose minimum exceeds the node limit', () => {
    const [nodes] = clusterStats([createMachineSetup('a', 5)], [5], 4);
    expect(nodes).toMatchObject({
      critical: true,
      detail: 'over the 4 node limit',
    });
  });

  test('reports extra disk when nothing scales', () => {
    const machine = { ...createMachineSetup('a', 2), additionalVolumeGib: 64 };
    const disk = clusterStats([machine], [2], 300)[3];
    expect(disk).toMatchObject({ value: '288', unit: 'GiB' });
    expect(disk.detail).toBe('incl. 128 GiB extra');
  });
});
