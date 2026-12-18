import config from '../../config.json';
import { toBillableBlocks } from './storageBlocks';

export interface StorageCostProps {
  // Requested size of each item, in GiB. Persistent volumes are the
  // applications' own: the volume the cluster keeps for itself is free and
  // not part of the list.
  persistentGib: number[];
  nfsGib: number[];
  snapshotGib: number[];
  timeConsumption: number;
}

export interface StorageBlocks {
  standard: number;
  nfs: number;
  snapshot: number;
}

// Every volume, share and snapshot is provisioned on its own, so each is
// rounded up to whole blocks before they are added up: two 16 GiB volumes
// bill two blocks, not one (pricing-discrepancies D08).
export const itemBlocks = (sizes: number[]) =>
  sizes.reduce((sum, gib) => sum + toBillableBlocks(gib), 0);

// Billed block count per storage type, before the NFS/snapshot multipliers.
export function billableStorageBlocks(
  props: Omit<StorageCostProps, 'timeConsumption'>,
): StorageBlocks {
  return {
    standard: itemBlocks(props.persistentGib),
    nfs: itemBlocks(props.nfsGib),
    snapshot: itemBlocks(props.snapshotGib),
  };
}

// Cost of each storage type; NFS and snapshot are priced at a multiple of the
// standard block rate.
export function calculateStorageCostBreakdown(
  props: StorageCostProps,
): StorageBlocks {
  const blocks = billableStorageBlocks(props);
  const blockCost = config.Storage.PricePerUnit * props.timeConsumption;

  return {
    standard: blocks.standard * blockCost,
    nfs: config.NFSStorage.multiplier * blocks.nfs * blockCost,
    snapshot: config.SnapshotStorage.multiplier * blocks.snapshot * blockCost,
  };
}

export default function calculateStorageCosts(props: StorageCostProps): number {
  const { standard, nfs, snapshot } = calculateStorageCostBreakdown(props);
  return standard + nfs + snapshot;
}
