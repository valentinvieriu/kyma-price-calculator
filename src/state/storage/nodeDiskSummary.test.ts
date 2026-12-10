import { describe, expect, test } from 'vite-plus/test';
import { nodeDiskSummary } from './nodeDiskSummary';

describe('nodeDiskSummary', () => {
  test('keeps whole numbers whole and singularises one node', () => {
    const size = { nodes: 1, extraDiskGib: 64 };
    expect(nodeDiskSummary(size, { min: size, max: size })).toEqual({
      text: '64 GiB extra across 1 node',
      rangeNote: null,
    });
  });

  test('shows fractional estimates with two decimals and the min-max range', () => {
    const summary = nodeDiskSummary(
      { nodes: 3.5, extraDiskGib: 112.5 },
      {
        min: { nodes: 2, extraDiskGib: 64 },
        max: { nodes: 5, extraDiskGib: 1600 },
      },
    );
    expect(summary.text).toBe('112,50 GiB extra across 3,50 nodes');
    expect(summary.rangeNote).toBe('64–1.600 GiB between minimum and maximum');
  });

  test('has no range note when min and max disks are equal', () => {
    const size = { nodes: 2, extraDiskGib: 0 };
    expect(
      nodeDiskSummary(size, { min: size, max: size }).rangeNote,
    ).toBeNull();
  });
});
