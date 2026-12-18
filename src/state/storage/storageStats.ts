import { atom } from 'jotai';
import { FREE_STORAGE_GIB } from '../../calculatorFunctions/storageCosts/storageRowView';
import { categoryShade } from '../breakdown/categoryColors';
import { poolStep } from '../breakdown/costLines';
import {
  type CostPrecision,
  formatAverage,
  formatCU,
  formatNumber,
} from '../../utils/format';
import { costPrecisionAtom } from '../displaySettings';
import { storageCostBreakdownAtom } from '../costState';
import { activeClusterSizeAtom, activeNodeVolumeAtom } from '../scenarioState';
import { SummaryStat } from '../summaryStat';
import { GiBQuantityState } from './GiBQuantityState';
import { nfsGiBQuantityState } from './nfsGiBQuantityState';
import { snapshotGiBQuantityState } from './snapshotGiBQuantityState';

export interface StorageAmount {
  gib: number;
  cu: number;
}

export interface StorageAmounts {
  // Stored size, which includes the free block every cluster brings.
  persistent: StorageAmount;
  nfs: StorageAmount;
  snapshot: StorageAmount;
  // Extra disk across all nodes; fractional for the estimate.
  nodeDisk: StorageAmount;
}

const KINDS = [
  ['persistent', 'Persistent Volumes'],
  ['nfs', 'Shared File Storage (NFS)'],
  ['snapshot', 'Volume Snapshots'],
  ['nodeDisk', 'Extra Node Disks'],
] as const;

// The "Storage Total" card: how much of each kind and what it costs, with
// the split of the storage cost as a bar. The colours match the storage lines in Explain, so
// a kind keeps its colour across the page.
export function storageStats(
  amounts: StorageAmounts,
  precision?: CostPrecision,
): SummaryStat[] {
  const total = KINDS.reduce((sum, [key]) => sum + amounts[key].cu, 0);

  return KINDS.map(([key, label], index) => {
    const { cu } = amounts[key];
    // Show what people entered, as the field does, and the free block apart.
    const gib =
      key === 'persistent'
        ? Math.max(0, amounts[key].gib - FREE_STORAGE_GIB)
        : amounts[key].gib;
    const share = total > 0 ? cu / total : 0;
    // The share bar already shows the split; a percentage of the storage
    // subtotal is no figure anyone budgets with.
    const cost = cu > 0 ? formatCU(cu, precision) : undefined;
    const note =
      key === 'persistent'
        ? `+ ${formatNumber(FREE_STORAGE_GIB)} GiB free`
        : key === 'nodeDisk'
          ? 'set in each pool'
          : undefined;
    return {
      label,
      value:
        key === 'nodeDisk' ? formatAverage(gib, precision) : formatNumber(gib),
      unit: 'GiB',
      detail: cost ?? note ?? 'none',
      color: categoryShade('storage', poolStep(index, KINDS.length)),
      share,
    };
  });
}

export const storageStatsAtom = atom<SummaryStat[]>((get) => {
  const breakdown = get(storageCostBreakdownAtom);
  return storageStats(
    {
      persistent: { gib: get(GiBQuantityState), cu: breakdown.standard },
      nfs: { gib: get(nfsGiBQuantityState), cu: breakdown.nfs },
      snapshot: { gib: get(snapshotGiBQuantityState), cu: breakdown.snapshot },
      nodeDisk: {
        gib: get(activeClusterSizeAtom).extraDiskGib,
        cu: get(activeNodeVolumeAtom),
      },
    },
    get(costPrecisionAtom),
  );
});
storageStatsAtom.debugLabel = 'storageStatsAtom';
