import config from '../../config.json';
import { formatNumber, plural } from '../../utils/format';
import { STORAGE_BLOCK_HOURLY_RATE } from '../rates';
import billedSizeNote from './billedSizeNote';
import { STORAGE_BLOCK_SIZE_GIB, toBillableBlocks } from './storageBlocks';

export const FREE_STORAGE_BLOCKS = config.Storage.FreeStorageBlocks;
export const FREE_STORAGE_GIB = FREE_STORAGE_BLOCKS * STORAGE_BLOCK_SIZE_GIB;

// Price of one block, e.g. "0,02 CU/h".
export const BLOCK_RATE_LABEL = `${formatNumber(STORAGE_BLOCK_HOURLY_RATE)} CU/h`;

// Blocks that are charged: the free allowance is deducted, never below zero.
export function billedBlocks(gib: number, freeBlocks: number): number {
  return Math.max(0, toBillableBlocks(gib) - freeBlocks);
}

// Requested sizes that round to the same number of blocks as the second block,
// e.g. 33 to 64 GiB for 32 GiB blocks.
export function blockRoundingExample(): { from: number; to: number } {
  return { from: STORAGE_BLOCK_SIZE_GIB + 1, to: 2 * STORAGE_BLOCK_SIZE_GIB };
}

export interface StorageRowView {
  // Block rounding remark, null for block-aligned sizes.
  note: string | null;
  // Formula text for the cost, null when nothing is requested.
  expression: string | null;
}

// What a storage row shows below its input: how the size is billed and the
// formula that leads to its cost.
export function storageRowView({
  gib,
  freeBlocks,
  multiplier,
  hours,
}: {
  gib: number;
  freeBlocks: number;
  multiplier: number;
  hours: number;
}): StorageRowView {
  const blocks = toBillableBlocks(gib);
  const blockCount =
    freeBlocks > 0 && blocks > 0
      ? `(${blocks} − ${freeBlocks} free) blocks`
      : plural(billedBlocks(gib, freeBlocks), 'block');
  const factor = multiplier !== 1 ? ` × ${multiplier}` : '';
  return {
    note: billedSizeNote(gib),
    expression:
      gib > 0
        ? `${blockCount}${factor} × ${BLOCK_RATE_LABEL} × ${hours} h`
        : null,
  };
}
