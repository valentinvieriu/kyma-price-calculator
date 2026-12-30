import { atom } from 'jotai';
import config from '../config.json';
import snapToStep from '../utils/snapToStep';
import { decodeJson, encodeJson } from '../utils/base64url';
import { REQUESTED_SIZE_STEP_GIB } from '../calculatorFunctions/storageCosts/storageBlocks';
import {
  additionalMachineSetupState,
  baseMachineSetupState,
  extraDiskError,
  minimumMaxNodes,
  minimumNodes,
  nodeRangeError,
  MachineSetup,
  MachineType,
} from './nodes/machineSetupState';
import {
  STORAGE_SETTINGS,
  StorageKind,
  storageItemsState,
  storageSizesAtom,
} from './storage/storageItems';
import { timeConsumptionState } from './additionalConfig/timeConsumptionState';
import { applyConversionRateState } from './additionalConfig/applyConversionRateState';
import {
  MAX_REDIS_INSTANCES,
  redisInstancesState,
} from './additionalConfig/redisState';
import { isRedisTier } from './additionalConfig/redisTiers';
import { CONFIG_UNREADABLE } from './modeState';

// Every user input as plain, serializable values. Used to reset the page and to
// share a configuration via URL.

export interface PoolSnapshot {
  machineType: string;
  vmSize: string;
  // Additional pools only. Null preserves a legacy estimate awaiting a choice.
  haZones?: boolean | null;
  // Absent in links from before the toggle existed: scaling then meant a
  // maximum above the minimum.
  autoscaling?: boolean;
  // Autoscaler minimum and maximum.
  nodes: number;
  maxNodes: number;
  extraVolumeGib: number;
  // Share of the running hours the pool spends at its maximum.
  loadPercent: number;
}

// Version 3 adds placement. Version 2 introduced item lists. Links without
// a version have one total per storage kind.
export const CONFIG_VERSION = 3;

export interface StorageSnapshot {
  // Requested GiB of each persistent volume of the applications; the
  // cluster's own free volume is not listed.
  volumes: number[];
  // Each shared file storage (NFS) instance.
  shares: number[];
  // Each retained volume snapshot.
  snapshots: number[];
}

export interface ConfigSnapshot {
  v: typeof CONFIG_VERSION;
  // The first pool is the base pool.
  pools: PoolSnapshot[];
  storage: StorageSnapshot;
  // The tier of each Redis cache, e.g. ["Standard1"]; empty for none.
  redis: string[];
  hoursPerMonth: number;
  conversionRate: number;
}

// Version 1, still accepted: one total per storage kind and one Redis tier.
// `standardGib` included the cluster's own free 32 GiB.
interface LegacyFields {
  storage?: { standardGib?: unknown; nfsGib?: unknown; snapshotGib?: unknown };
  redisTier?: unknown;
}

const machineTypes: MachineType[] = config.nodeConfig.MachineTypes;
const { AutoScalerMin, AutoScalerMax, AdditionalNodeVolume } =
  config.nodeConfig;

export const DEFAULT_SNAPSHOT: ConfigSnapshot = {
  v: CONFIG_VERSION,
  pools: [
    {
      machineType: machineTypes[0].value,
      vmSize: machineTypes[0].VMSizeOptions[0].value,
      autoscaling: false,
      nodes: AutoScalerMin.Default,
      maxNodes: AutoScalerMin.Default,
      extraVolumeGib: AdditionalNodeVolume.Default,
      loadPercent: config.TimeAtMax.Default,
    },
  ],
  storage: { volumes: [], shares: [], snapshots: [] },
  redis: [],
  hoursPerMonth: config.TimeConsumption.Default,
  conversionRate: config.ConversionRate.Default,
};

function toPoolSnapshot(machine: MachineSetup, index: number): PoolSnapshot {
  return {
    machineType: machine.machineType.value,
    vmSize: machine.VMSize.value,
    ...(index > 0 && { haZones: machine.haZones ?? null }),
    autoscaling: machine.autoscaling,
    nodes: machine.minAutoscaler,
    maxNodes: machine.maxAutoscaler,
    extraVolumeGib: machine.additionalVolumeGib,
    loadPercent: machine.loadPercent,
  };
}

function toMachineSetup(pool: PoolSnapshot, id: string): MachineSetup {
  const machineType =
    machineTypes.find(({ value }) => value === pool.machineType) ??
    machineTypes[0];
  return {
    id,
    machineType,
    ...(typeof pool.haZones === 'boolean' && { haZones: pool.haZones }),
    VMSize:
      machineType.VMSizeOptions.find(({ value }) => value === pool.vmSize) ??
      machineType.VMSizeOptions[0],
    autoscaling: pool.autoscaling ?? pool.maxNodes > pool.nodes,
    minAutoscaler: pool.nodes,
    maxAutoscaler: Math.max(pool.nodes, pool.maxNodes),
    additionalVolumeGib: pool.extraVolumeGib,
    loadPercent: pool.loadPercent,
  };
}

const toItems = (sizes: number[]) =>
  sizes.map((gib) => ({ id: crypto.randomUUID(), gib }));

export const configSnapshotAtom = atom(
  (get): ConfigSnapshot => ({
    v: CONFIG_VERSION,
    pools: [
      get(baseMachineSetupState),
      ...get(additionalMachineSetupState),
    ].map(toPoolSnapshot),
    storage: {
      volumes: get(storageSizesAtom).persistent,
      shares: get(storageSizesAtom).nfs,
      snapshots: get(storageSizesAtom).snapshot,
    },
    redis: get(redisInstancesState).map(({ tier }) => tier),
    hoursPerMonth: get(timeConsumptionState),
    conversionRate: get(applyConversionRateState),
  }),
  (_get, set, snapshot: ConfigSnapshot) => {
    const sanitized = sanitizeSnapshot(snapshot);
    const { pools, storage, redis } = sanitized;
    const [base, ...additional] = pools;
    set(baseMachineSetupState, toMachineSetup(base, 'base'));
    set(
      additionalMachineSetupState,
      additional.map((pool) => toMachineSetup(pool, crypto.randomUUID())),
    );
    set(storageItemsState, {
      persistent: toItems(storage.volumes),
      nfs: toItems(storage.shares),
      snapshot: toItems(storage.snapshots),
    });
    set(
      redisInstancesState,
      redis.map((key) => ({
        id: crypto.randomUUID(),
        tier: key,
        storageGib:
          config.RedisCosts.Tiers.find((tier) => tier.key === key)
            ?.storageGib ?? 0,
      })),
    );
    set(timeConsumptionState, sanitized.hoursPerMonth);
    set(applyConversionRateState, sanitized.conversionRate);
  },
);
configSnapshotAtom.debugLabel = 'configSnapshotAtom';

interface Bounds {
  Default: number;
  Min: number;
  Max: number;
  Step: number;
}

// Storage sizes keep the GiB the user asked for, not the billed block size.
const gibBounds = (bounds: Bounds): Bounds => ({
  ...bounds,
  Step: REQUESTED_SIZE_STEP_GIB,
});

function clamp(value: unknown, bounds: Bounds): number {
  return (
    snapToStep(Number(value), {
      min: bounds.Min,
      max: bounds.Max,
      step: bounds.Step,
    }) ?? bounds.Default
  );
}

// A version 1 total as the one item it stands for. Its persistent total
// included the cluster's free volume, which is no longer listed.
function legacyStorage(legacy: LegacyFields['storage']): StorageSnapshot {
  const total = (value: unknown, bounds: Bounds, included = 0) => {
    const gib = clamp(value, { ...gibBounds(bounds), Default: 0 }) - included;
    return gib > 0 ? [gib] : [];
  };
  return {
    volumes: total(legacy?.standardGib, config.Storage, FREE_GIB),
    shares: total(legacy?.nfsGib, config.NFSStorage),
    snapshots: total(legacy?.snapshotGib, config.SnapshotStorage),
  };
}

// Items of one kind: sizes kept in range, at most the kind's limit. Entries
// that are not numbers are left out rather than guessed.
function sanitizeItems(value: unknown, kind: StorageKind): number[] {
  if (!Array.isArray(value)) return [];
  const settings = STORAGE_SETTINGS[kind];
  return value
    .filter((gib) => typeof gib === 'number' && Number.isFinite(gib))
    .slice(0, settings.MaxItems)
    .map((gib) => clamp(gib, gibBounds(settings)));
}

function sanitizeStorage(
  snapshot: Partial<ConfigSnapshot> & LegacyFields,
): StorageSnapshot {
  const storage = snapshot.storage as Partial<StorageSnapshot> | undefined;
  if (snapshot.v === undefined) return legacyStorage(snapshot.storage);
  return {
    volumes: sanitizeItems(storage?.volumes, 'persistent'),
    shares: sanitizeItems(storage?.shares, 'nfs'),
    snapshots: sanitizeItems(storage?.snapshots, 'snapshot'),
  };
}

// Version 1 had one tier, None for no cache; unknown tiers are left out.
function sanitizeRedis(
  snapshot: Partial<ConfigSnapshot> & LegacyFields,
): string[] {
  const tiers =
    snapshot.v !== undefined
      ? Array.isArray(snapshot.redis)
        ? snapshot.redis
        : []
      : [snapshot.redisTier];
  return tiers
    .filter((tier): tier is string => typeof tier === 'string')
    .filter(isRedisTier)
    .slice(0, MAX_REDIS_INSTANCES);
}

const FREE_GIB = config.Storage.FreeStorageBlocks * config.Storage.Step;

// Snapshots can come from a hand-edited URL: keep every value in range and
// force the base pool onto the machine type it is restricted to.
function sanitizeSnapshot(
  snapshot: Partial<ConfigSnapshot> & LegacyFields,
): ConfigSnapshot {
  const pools = Array.isArray(snapshot.pools) ? snapshot.pools : [];
  const [base = DEFAULT_SNAPSHOT.pools[0], ...additional] = pools;
  const sanitizePool = (pool: PoolSnapshot, isBase: boolean) => {
    const legacy = snapshot.v !== CONFIG_VERSION;
    const haZones = !isBase && !legacy ? pool.haZones : undefined;
    // Older estimates always billed at least one node per additional pool.
    const nodes = clamp(pool.nodes, {
      ...AutoScalerMin,
      Min: legacy && !isBase ? 1 : minimumNodes(isBase, haZones ?? undefined),
    });
    // Links from before the maximum existed: Kyma's default for the base
    // pool, a fixed size for worker node pools (they have no default).
    const maxNodes = clamp(pool.maxNodes, {
      ...AutoScalerMax,
      Default: isBase ? Math.max(nodes, AutoScalerMax.Default) : nodes,
      Min: minimumMaxNodes(nodes),
    });
    const autoscaling =
      typeof pool.autoscaling === 'boolean'
        ? pool.autoscaling
        : maxNodes > nodes;
    return {
      machineType: isBase ? machineTypes[0].value : String(pool.machineType),
      vmSize: String(pool.vmSize),
      // Below three nodes only single-zone placement was ever possible.
      ...(!isBase && {
        haZones:
          legacy && nodes < AutoScalerMin.Min ? false : (haZones ?? null),
      }),
      autoscaling,
      nodes,
      // A fixed-size pool has no room to scale, whatever the link said.
      maxNodes: autoscaling ? maxNodes : minimumMaxNodes(nodes),
      extraVolumeGib: clamp(pool.extraVolumeGib, AdditionalNodeVolume),
      // Links from before load profiles assumed no scaling; keep their total.
      loadPercent: clamp(pool.loadPercent, {
        ...config.TimeAtMax,
        Default: 0,
      }),
    };
  };

  return {
    v: CONFIG_VERSION,
    pools: [
      sanitizePool(base, true),
      ...additional.map((pool) => sanitizePool(pool, false)),
    ],
    storage: sanitizeStorage(snapshot),
    redis: sanitizeRedis(snapshot),
    hoursPerMonth: clamp(snapshot.hoursPerMonth, config.TimeConsumption),
    conversionRate: clamp(snapshot.conversionRate, config.ConversionRate),
  };
}

export const encodeSnapshot = (snapshot: ConfigSnapshot) =>
  encodeJson(snapshot);

// Any object of a known version decodes; setting it on configSnapshotAtom
// sanitizes the values. A newer version cannot be read, rather than be read
// wrong.
export function decodeSnapshot(encoded: string): ConfigSnapshot | null {
  const decoded = decodeJson(encoded) as { v?: unknown } | null;
  if (!decoded || typeof decoded !== 'object') return null;
  if (
    decoded.v !== undefined &&
    decoded.v !== 2 &&
    decoded.v !== CONFIG_VERSION
  )
    return null;
  return decoded as ConfigSnapshot;
}

// Validate placement, node counts and disk before the editor can clamp
// them and show a different cluster. The Examples builder uses the same check.
export function readConfigLink(encoded: string) {
  const snapshot = decodeSnapshot(encoded);
  if (!snapshot) return { snapshot: null, error: CONFIG_UNREADABLE };
  if (
    snapshot.v === CONFIG_VERSION &&
    (!Array.isArray(snapshot.pools) || !snapshot.pools.length)
  )
    return { snapshot: null, error: 'The configuration needs a base pool.' };
  if (Array.isArray(snapshot.pools)) {
    for (const [index, pool] of snapshot.pools.entries()) {
      if (!pool) return { snapshot: null, error: CONFIG_UNREADABLE };
      if (pool.extraVolumeGib !== undefined) {
        const error = extraDiskError(pool.extraVolumeGib);
        if (error) return { snapshot: null, error };
      }
      if (snapshot.v !== CONFIG_VERSION) {
        if (pool.haZones !== undefined)
          return {
            snapshot: null,
            error: 'Availability zones require a version 3 configuration.',
          };
        continue;
      }
      const { haZones, nodes, maxNodes, autoscaling } = pool;
      if (!index && haZones !== undefined)
        return {
          snapshot: null,
          error: 'Kyma manages availability zones for the base pool.',
        };
      if (index && haZones !== null && typeof haZones !== 'boolean')
        return {
          snapshot: null,
          error: `Additional Pool ${index} needs a valid haZones setting.`,
        };
      const reason = nodeRangeError(
        !index,
        haZones ?? undefined,
        nodes,
        maxNodes,
      );
      if (reason)
        return {
          snapshot: null,
          error: `${index ? `Additional Pool ${index}` : 'Base Pool'} — ${reason}`,
        };
      if (autoscaling !== undefined && typeof autoscaling !== 'boolean')
        return {
          snapshot: null,
          error: 'The autoscaling setting must be true or false.',
        };
      if (autoscaling === false && nodes !== maxNodes)
        return {
          snapshot: null,
          error: 'A fixed pool needs equal minimum and maximum node counts.',
        };
    }
  }
  return { snapshot, error: null };
}

export function isDefaultSnapshot(snapshot: ConfigSnapshot): boolean {
  return JSON.stringify(snapshot) === JSON.stringify(DEFAULT_SNAPSHOT);
}
