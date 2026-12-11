import { atom } from 'jotai';
import { storageCostBreakdownAtom } from '../costState';
import {
  activeNodeVolumeAtom,
  activeScenarioCategoriesAtom,
} from '../scenarioState';

// Storage kinds differ in how applications use them, so the storage section
// shows its subtotal split into these groups.
export interface StorageGroupSubtotals {
  // Whole storage section; follows the active scenario.
  total: number;
  applicationData: number;
  backups: number;
  nodeDisks: number;
}

export function storageGroupSubtotals(
  total: number,
  breakdown: { standard: number; nfs: number; snapshot: number },
  nodeVolume: number,
): StorageGroupSubtotals {
  return {
    total,
    applicationData: breakdown.standard + breakdown.nfs,
    backups: breakdown.snapshot,
    nodeDisks: nodeVolume,
  };
}

export const storageGroupsAtom = atom<StorageGroupSubtotals>((get) =>
  storageGroupSubtotals(
    get(activeScenarioCategoriesAtom).storageCosts,
    get(storageCostBreakdownAtom),
    get(activeNodeVolumeAtom),
  ),
);
storageGroupsAtom.debugLabel = 'storageGroupsAtom';
