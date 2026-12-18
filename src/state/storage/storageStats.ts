import { atom } from 'jotai';
import { FREE_STORAGE_GIB } from '../../calculatorFunctions/storageCosts/storageRowView';
import { categoryShade } from '../breakdown/categoryColors';
import { poolStep } from '../breakdown/costLines';
import {
  type CostPrecision,
  formatAverage,
  formatCurrency,
  formatNumber,
  plural,
} from '../../utils/format';
import { costPrecisionAtom } from '../displaySettings';
import { applyConversionRateState } from '../additionalConfig/applyConversionRateState';
import { storageCostBreakdownAtom } from '../costState';
import { activeClusterSizeAtom, activeNodeVolumeAtom } from '../scenarioState';
import { SummaryStat } from '../summaryStat';
import { storageSizesAtom } from './storageItems';

export interface StorageAmount {
  gib: number;
  cu: number;
  // Volumes, shares or snapshots; absent for extra node disks.
  items?: number;
}

export interface StorageAmounts {
  // The applications' own volumes, without the cluster's free one.
  persistent: StorageAmount;
  nfs: StorageAmount;
  snapshot: StorageAmount;
  // Extra disk across all nodes; fractional for the estimate.
  nodeDisk: StorageAmount;
}

const KINDS = [
  ['persistent', 'Persistent Volumes', 'volume'],
  ['nfs', 'Shared File Storage (NFS)', 'share'],
  ['snapshot', 'Volume Snapshots', 'snapshot'],
  ['nodeDisk', 'Extra Node Disks', 'disk'],
] as const;

// The "Storage Total" card: how much of each kind and what it costs, with
// the split of the storage cost as a bar. The colours match the storage lines in Explain, so
// a kind keeps its colour across the page.
export function storageStats(
  amounts: StorageAmounts,
  precision?: CostPrecision,
  // Price per CU: the tiles give the cost in the currency, like the storage
  // cards above them and the section subtotal.
  conversionRate = 1,
): SummaryStat[] {
  const total = KINDS.reduce((sum, [key]) => sum + amounts[key].cu, 0);

  return KINDS.map(([key, label, noun], index) => {
    const { cu, gib, items } = amounts[key];
    const share = total > 0 ? cu / total : 0;
    // The share bar already shows the split; a percentage of the storage
    // subtotal is no figure anyone budgets with.
    // Several items say how many, since the GiB alone hide that each is
    // rounded to blocks on its own.
    const count = items && items > 1 ? `${plural(items, noun)} · ` : '';
    const cost =
      cu > 0
        ? `${count}${formatCurrency(cu * conversionRate, precision)}`
        : undefined;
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
  const sizes = get(storageSizesAtom);
  const amount = (list: number[], cu: number): StorageAmount => ({
    gib: list.reduce((sum, gib) => sum + gib, 0),
    cu,
    items: list.length,
  });
  return storageStats(
    {
      persistent: amount(sizes.persistent, breakdown.standard),
      nfs: amount(sizes.nfs, breakdown.nfs),
      snapshot: amount(sizes.snapshot, breakdown.snapshot),
      nodeDisk: {
        gib: get(activeClusterSizeAtom).extraDiskGib,
        cu: get(activeNodeVolumeAtom),
      },
    },
    get(costPrecisionAtom),
    get(applyConversionRateState),
  );
});
storageStatsAtom.debugLabel = 'storageStatsAtom';
