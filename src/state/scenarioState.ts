import { atom } from 'jotai';
import {
  canScaleAtom,
  clusterSizeAtom,
  CostScenario,
  scenarioCategoriesAtom,
  storageBlockCostsAtom,
} from './costState';

// Which autoscaling scenario the page is inspecting. Automatically falls back
// to 'estimated' (which equals min and max) when no pool has room to scale.
export const selectedScenarioAtom = atom<CostScenario>('estimated');
selectedScenarioAtom.debugLabel = 'selectedScenarioAtom';

export const effectiveScenarioAtom = atom<CostScenario>((get) =>
  get(canScaleAtom) ? get(selectedScenarioAtom) : 'estimated',
);
effectiveScenarioAtom.debugLabel = 'effectiveScenarioAtom';

export const activeScenarioCategoriesAtom = atom(
  (get) => get(scenarioCategoriesAtom)[get(effectiveScenarioAtom)],
);
activeScenarioCategoriesAtom.debugLabel = 'activeScenarioCategoriesAtom';

// Extra node disks are billed as storage but follow the node count.
export const activeNodeVolumeAtom = atom(
  (get) =>
    get(activeScenarioCategoriesAtom).storageCosts - get(storageBlockCostsAtom),
);
activeNodeVolumeAtom.debugLabel = 'activeNodeVolumeAtom';

export const activeClusterSizeAtom = atom(
  (get) => get(clusterSizeAtom)[get(effectiveScenarioAtom)],
);
activeClusterSizeAtom.debugLabel = 'activeClusterSizeAtom';
