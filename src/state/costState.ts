import { atom } from 'jotai';
import {
  additionalMachineSetupState,
  baseMachineSetupState,
  canScaleOut,
  MachineSetup,
} from './nodes/machineSetupState';
import { storageSizesAtom, StorageKind } from './storage/storageItems';
import { timeConsumptionState } from './additionalConfig/timeConsumptionState';
import { applyConversionRateState } from './additionalConfig/applyConversionRateState';
import { redisInstancesState, RedisSize } from './additionalConfig/redisState';
import { averageNodes } from './nodes/loadProfiles';
import calculateNodeConfigCosts from '../calculatorFunctions/nodeConfigCosts/calculateNodeConfigCosts';
import calculateAdditionalNodeVolumeCosts from '../calculatorFunctions/storageCosts/calculateAdditionalNodeVolumeCosts';
import calculateStorageCosts, {
  calculateStorageCostBreakdown,
  StorageBlocks,
} from '../calculatorFunctions/storageCosts/calculateStorageCosts';
import calculateAdditionalCosts from '../calculatorFunctions/additionalConfig/calculateAdditionalCosts';
import calculateTotalCosts, {
  TotalCosts,
} from '../calculatorFunctions/totalCosts/calculateTotalCosts';

// What the bill is made of with every pool at its minimum, at its maximum,
// or averaging out over each pool's load profile: the estimate.
export type CostScenario = 'min' | 'estimated' | 'max';

export interface PoolScenarioCosts {
  // Average node count; fractional for the estimate.
  nodes: number;
  compute: number;
  volume: number;
}

export interface PoolCosts {
  machine: MachineSetup;
  // Compute is billed under Worker Nodes, extra node volume under Storage.
  // Both at the pool's load profile.
  computeCosts: number;
  volumeCosts: number;
  scenarios: Record<CostScenario, PoolScenarioCosts>;
}

export type CostRange = Record<CostScenario, TotalCosts>;

export interface CostReport {
  pools: PoolCosts[];
  timeConsumption: number;
  // Requested size of every item, per kind.
  storage: Record<StorageKind, number[]>;
  redis: RedisSize[];
  conversionRate: number;
  nodeConfigCosts: number;
  storageCosts: number;
  additionalCosts: number;
  totalCosts: TotalCosts;
  costRange: CostRange;
}

const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);

export const machineSetupsAtom = atom<MachineSetup[]>((get) => [
  get(baseMachineSetupState),
  ...get(additionalMachineSetupState),
]);
machineSetupsAtom.debugLabel = 'machineSetupsAtom';

export function poolScenarioCosts(
  machine: MachineSetup,
  nodes: number,
  timeConsumption: number,
): PoolScenarioCosts {
  return {
    nodes,
    compute: calculateNodeConfigCosts({
      timeConsumption,
      computeUnits: machine.VMSize.computeUnits,
      nodes,
      machineTypeFactor: machine.machineType.multiple,
    }),
    volume: calculateAdditionalNodeVolumeCosts({
      additionalVolumeGib: machine.additionalVolumeGib,
      nodes,
      timeConsumption,
    }),
  };
}

export function poolCosts(
  machine: MachineSetup,
  timeConsumption: number,
): PoolCosts {
  const { minAutoscaler: min, maxAutoscaler: max, loadPercent } = machine;
  const scenarios = {
    min: poolScenarioCosts(machine, min, timeConsumption),
    estimated: poolScenarioCosts(
      machine,
      averageNodes(min, max, loadPercent),
      timeConsumption,
    ),
    max: poolScenarioCosts(machine, Math.max(min, max), timeConsumption),
  };
  return {
    machine,
    computeCosts: scenarios.estimated.compute,
    volumeCosts: scenarios.estimated.volume,
    scenarios,
  };
}

export const poolCostsAtom = atom<PoolCosts[]>((get) => {
  const hours = get(timeConsumptionState);
  return get(machineSetupsAtom).map((machine) => poolCosts(machine, hours));
});
poolCostsAtom.debugLabel = 'poolCostsAtom';

export const nodeConfigCostsAtom = atom<number>((get) =>
  sum(get(poolCostsAtom).map((pool) => pool.computeCosts)),
);
nodeConfigCostsAtom.debugLabel = 'nodeConfigCostsAtom';

export interface ClusterScenarioSize {
  // Fractional for the estimate.
  nodes: number;
  extraDiskGib: number;
}

// Node and extra-disk counts across every pool, per scenario, so the
// configuration can show the same figures the costs are billed on.
export const clusterSizeAtom = atom<Record<CostScenario, ClusterScenarioSize>>(
  (get) => {
    const pools = get(poolCostsAtom);
    const size = (scenario: CostScenario): ClusterScenarioSize => ({
      nodes: sum(pools.map(({ scenarios }) => scenarios[scenario].nodes)),
      extraDiskGib: sum(
        pools.map(
          ({ machine, scenarios }) =>
            machine.additionalVolumeGib * scenarios[scenario].nodes,
        ),
      ),
    });
    return { min: size('min'), estimated: size('estimated'), max: size('max') };
  },
);
clusterSizeAtom.debugLabel = 'clusterSizeAtom';

const storageCostProps = (sizes: Record<StorageKind, number[]>) => ({
  persistentGib: sizes.persistent,
  nfsGib: sizes.nfs,
  snapshotGib: sizes.snapshot,
});

// Storage the user configured directly; it does not change with load.
export const storageBlockCostsAtom = atom<number>((get) =>
  calculateStorageCosts({
    ...storageCostProps(get(storageSizesAtom)),
    timeConsumption: get(timeConsumptionState),
  }),
);
storageBlockCostsAtom.debugLabel = 'storageBlockCostsAtom';

export const storageCostsAtom = atom<number>(
  (get) =>
    get(storageBlockCostsAtom) +
    sum(get(poolCostsAtom).map((pool) => pool.volumeCosts)),
);
storageCostsAtom.debugLabel = 'storageCostsAtom';

// Cost of each item in the storage lists, in their order: each is billed on
// its own, so each row can show what it adds.
export const storageItemCostsAtom = atom<Record<StorageKind, number[]>>(
  (get) => {
    const sizes = get(storageSizesAtom);
    const timeConsumption = get(timeConsumptionState);
    const none = { persistentGib: [], nfsGib: [], snapshotGib: [] };
    const cost = (props: Partial<Record<keyof typeof none, number[]>>) =>
      calculateStorageCosts({ ...none, ...props, timeConsumption });
    return {
      persistent: sizes.persistent.map((gib) => cost({ persistentGib: [gib] })),
      nfs: sizes.nfs.map((gib) => cost({ nfsGib: [gib] })),
      snapshot: sizes.snapshot.map((gib) => cost({ snapshotGib: [gib] })),
    };
  },
);
storageItemCostsAtom.debugLabel = 'storageItemCostsAtom';

// Same total as storageCostsAtom, split by what the user configured.
export interface StorageCostBreakdown extends StorageBlocks {
  nodeVolume: number;
}

export const storageCostBreakdownAtom = atom<StorageCostBreakdown>((get) => ({
  ...calculateStorageCostBreakdown({
    ...storageCostProps(get(storageSizesAtom)),
    timeConsumption: get(timeConsumptionState),
  }),
  nodeVolume: sum(get(poolCostsAtom).map((pool) => pool.volumeCosts)),
}));
storageCostBreakdownAtom.debugLabel = 'storageCostBreakdownAtom';

// Cost of each Redis cache, in the order of the list.
export const redisCostsAtom = atom<number[]>((get) => {
  const timeConsumption = get(timeConsumptionState);
  return get(redisInstancesState).map(({ storageGib }) =>
    calculateAdditionalCosts({ redisStorageGib: storageGib, timeConsumption }),
  );
});
redisCostsAtom.debugLabel = 'redisCostsAtom';

// Redis caches are currently the only additional service.
export const additionalCostsAtom = atom<number>((get) =>
  sum(get(redisCostsAtom)),
);
additionalCostsAtom.debugLabel = 'additionalCostsAtom';

export const totalCostsAtom = atom<TotalCosts>((get) =>
  calculateTotalCosts({
    nodeConfigCosts: get(nodeConfigCostsAtom),
    storageCosts: get(storageCostsAtom),
    additionalCosts: get(additionalCostsAtom),
    conversionRatio: get(applyConversionRateState),
  }),
);
totalCostsAtom.debugLabel = 'totalCostsAtom';

export interface ScenarioCategories {
  nodeConfigCosts: number;
  storageCosts: number;
  additionalCosts: number;
  totalCosts: TotalCosts;
}

// The cost categories for one scenario. Storage and services are fixed, only
// the worker node pools and their extra disks follow the node count.
export const scenarioCategoriesAtom = atom<
  Record<CostScenario, ScenarioCategories>
>((get) => {
  const pools = get(poolCostsAtom);
  const storageBlocks = get(storageBlockCostsAtom);
  const additionalCosts = get(additionalCostsAtom);
  const conversionRatio = get(applyConversionRateState);

  const categories = (scenario: CostScenario): ScenarioCategories => {
    const nodeConfigCosts = sum(
      pools.map(({ scenarios }) => scenarios[scenario].compute),
    );
    const storageCosts =
      storageBlocks +
      sum(pools.map(({ scenarios }) => scenarios[scenario].volume));
    return {
      nodeConfigCosts,
      storageCosts,
      additionalCosts,
      totalCosts: calculateTotalCosts({
        nodeConfigCosts,
        storageCosts,
        additionalCosts,
        conversionRatio,
      }),
    };
  };
  return {
    min: categories('min'),
    estimated: categories('estimated'),
    max: categories('max'),
  };
});
scenarioCategoriesAtom.debugLabel = 'scenarioCategoriesAtom';

// How far the bill can move with the load: from every pool at its minimum to
// every pool at its maximum, with the estimate in between.
export const costRangeAtom = atom<CostRange>((get) => {
  const categories = get(scenarioCategoriesAtom);
  return {
    min: categories.min.totalCosts,
    estimated: categories.estimated.totalCosts,
    max: categories.max.totalCosts,
  };
});
costRangeAtom.debugLabel = 'costRangeAtom';

// True when at least one pool may grow beyond its minimum.
export const canScaleAtom = atom<boolean>((get) =>
  get(machineSetupsAtom).some(canScaleOut),
);
canScaleAtom.debugLabel = 'canScaleAtom';

// Snapshot of every input and computed cost, used for file export.
export const costReportAtom = atom<CostReport>((get) => ({
  pools: get(poolCostsAtom),
  timeConsumption: get(timeConsumptionState),
  storage: get(storageSizesAtom),
  redis: get(redisInstancesState).map(({ tier, storageGib }) => ({
    tier,
    storageGib,
  })),
  conversionRate: get(applyConversionRateState),
  nodeConfigCosts: get(nodeConfigCostsAtom),
  storageCosts: get(storageCostsAtom),
  additionalCosts: get(additionalCostsAtom),
  totalCosts: get(totalCostsAtom),
  costRange: get(costRangeAtom),
}));
costReportAtom.debugLabel = 'costReportAtom';
