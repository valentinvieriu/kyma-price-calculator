import calculateStorageCosts, {
  billableStorageBlocks,
  calculateStorageCostBreakdown,
  itemBlocks,
} from './calculateStorageCosts';
import { expect, test, describe } from 'vite-plus/test';

// Config values (from config.json)
// Storage.PricePerUnit = 0.02
// Storage.Step = 32
// NFSStorage.multiplier = 3
// SnapshotStorage.multiplier = 1
// The cluster's own 32 GiB volume is free and not among the persistent volumes.

const ONE_BLOCK = 0.02 * 720;
const none = {
  persistentGib: [],
  nfsGib: [],
  snapshotGib: [],
  timeConsumption: 720,
};

describe('calculateStorageCosts — zero / boundary cases', () => {
  test('returns zero without any items', () => {
    expect(calculateStorageCosts(none)).toBe(0);
  });

  test('returns zero for items of 0 GiB', () => {
    expect(
      calculateStorageCosts({
        ...none,
        persistentGib: [0],
        nfsGib: [0, 0],
        snapshotGib: [0],
      }),
    ).toBe(0);
  });

  test('returns zero when timeConsumption is zero', () => {
    expect(
      calculateStorageCosts({
        persistentGib: [1024],
        nfsGib: [1056],
        snapshotGib: [2048],
        timeConsumption: 0,
      }),
    ).toBe(0);
  });
});

describe('calculateStorageCosts — persistent volumes', () => {
  test('bills every block of the applications’ own volumes', () => {
    // The cluster's free block is its own volume, so 32 GiB of data is 1 block.
    expect(calculateStorageCosts({ ...none, persistentGib: [32] })).toBe(
      ONE_BLOCK,
    );
    expect(calculateStorageCosts({ ...none, persistentGib: [64] })).toBe(
      2 * ONE_BLOCK,
    );
  });

  test('scales linearly with timeConsumption', () => {
    const half = calculateStorageCosts({
      ...none,
      persistentGib: [64],
      timeConsumption: 360,
    });
    const full = calculateStorageCosts({ ...none, persistentGib: [64] });
    expect(full).toBe(half * 2);
  });
});

describe('calculateStorageCosts — each item rounds on its own', () => {
  test.each([
    // 33 GiB → 2 blocks
    ['one volume over a block', { persistentGib: [33] }, 2 * ONE_BLOCK],
    // Two 16 GiB volumes are two blocks, not one.
    ['two small volumes', { persistentGib: [16, 16] }, 2 * ONE_BLOCK],
    // 40 GiB → 2 blocks at 3x, 1 GiB → 1 block at 3x
    ['two shares', { nfsGib: [40, 1] }, 3 * 3 * ONE_BLOCK],
    // 1 GiB → 1 block at 1x, twice
    ['two snapshots', { snapshotGib: [1, 1] }, 2 * ONE_BLOCK],
  ])('%s', (_label, quantities, expected) => {
    expect(calculateStorageCosts({ ...none, ...quantities })).toBeCloseTo(
      expected,
      10,
    );
  });

  test('itemBlocks adds the rounded blocks of every item', () => {
    expect(itemBlocks([])).toBe(0);
    expect(itemBlocks([1, 32, 33, 0])).toBe(1 + 1 + 2);
  });
});

describe('calculateStorageCosts — multipliers', () => {
  test('nfs costs 3x and snapshots 1x standard for equal blocks', () => {
    const standard = calculateStorageCosts({ ...none, persistentGib: [64] });
    const nfs = calculateStorageCosts({ ...none, nfsGib: [64] });
    const snapshot = calculateStorageCosts({ ...none, snapshotGib: [64] });

    expect(nfs).toBeCloseTo(standard * 3, 5);
    expect(snapshot).toBe(standard);
  });
});

describe('calculateStorageCosts — combined types', () => {
  test('total storage costs with all types combined', () => {
    // standard: 0.02 * 516 * (1024/32) = 330.24
    // nfs:  3 * 0.02 * 516 * (1056/32) = 1021.68
    // snapshot: 1 * 0.02 * 516 * (2048/32) = 660.48
    // total: 2012.4
    const storageCosts = calculateStorageCosts({
      persistentGib: [512, 512],
      nfsGib: [1056],
      snapshotGib: [1024, 1024],
      timeConsumption: 516,
    });

    expect(storageCosts).toBeCloseTo(2012.4, 10);
  });

  test('a single item per kind costs what the totals cost', () => {
    // Links from before item lists carried one total per kind.
    expect(
      calculateStorageCosts({ ...none, persistentGib: [64], nfsGib: [64] }),
    ).toBeCloseTo(2 * ONE_BLOCK + 2 * 3 * ONE_BLOCK, 10);
  });
});

describe('billableStorageBlocks and calculateStorageCostBreakdown', () => {
  const props = {
    persistentGib: [100, 28], // 4 + 1 blocks
    nfsGib: [40], // rounds up to 2 blocks
    snapshotGib: [32],
    timeConsumption: 720,
  };

  test('counts billed blocks per type before multipliers', () => {
    expect(billableStorageBlocks(props)).toEqual({
      standard: 5,
      nfs: 2,
      snapshot: 1,
    });
  });

  test('breakdown applies multipliers and sums to the total', () => {
    const breakdown = calculateStorageCostBreakdown(props);

    expect(breakdown.standard).toBeCloseTo(5 * ONE_BLOCK, 10);
    expect(breakdown.nfs).toBeCloseTo(2 * 3 * ONE_BLOCK, 10);
    expect(breakdown.snapshot).toBeCloseTo(ONE_BLOCK, 10);
    expect(breakdown.standard + breakdown.nfs + breakdown.snapshot).toBeCloseTo(
      calculateStorageCosts(props),
      10,
    );
  });
});
