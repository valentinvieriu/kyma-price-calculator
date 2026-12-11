import { describe, expect, test } from 'vite-plus/test';
import {
  BLOCK_RATE_LABEL,
  FREE_STORAGE_GIB,
  billedBlocks,
  blockRoundingExample,
  storageRowView,
} from './storageRowView';

describe('billedBlocks', () => {
  test('rounds up to blocks and deducts the free allowance', () => {
    expect(billedBlocks(0, 1)).toBe(0);
    expect(billedBlocks(32, 1)).toBe(0);
    expect(billedBlocks(33, 1)).toBe(1);
    expect(billedBlocks(100, 0)).toBe(4);
  });
});

describe('storageRowView', () => {
  test('shows no formula for an empty row', () => {
    expect(
      storageRowView({ gib: 0, freeBlocks: 1, multiplier: 1, hours: 720 }),
    ).toEqual({ note: null, expression: null });
  });

  test('deducts free blocks in the formula', () => {
    const view = storageRowView({
      gib: 100,
      freeBlocks: 1,
      multiplier: 1,
      hours: 720,
    });
    expect(view.note).toBe('Billed as 128 GiB (4 blocks)');
    expect(view.expression).toBe(
      `(4 − 1 free) blocks × ${BLOCK_RATE_LABEL} × 720 h`,
    );
  });

  test('includes the price multiplier and omits it at 1', () => {
    expect(
      storageRowView({ gib: 64, freeBlocks: 0, multiplier: 3, hours: 24 })
        .expression,
    ).toBe(`2 blocks × 3 × ${BLOCK_RATE_LABEL} × 24 h`);
    expect(
      storageRowView({ gib: 64, freeBlocks: 0, multiplier: 1, hours: 24 })
        .expression,
    ).toBe(`2 blocks × ${BLOCK_RATE_LABEL} × 24 h`);
  });

  test('exposes the free allowance and rounding example', () => {
    expect(FREE_STORAGE_GIB).toBe(32);
    expect(blockRoundingExample()).toEqual({ from: 33, to: 64 });
  });
});
