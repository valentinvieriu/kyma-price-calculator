import { createStore } from 'jotai';
import { beforeEach, describe, expect, test } from 'vite-plus/test';
import config from '../config.json';
import {
  ConfigSnapshot,
  configSnapshotAtom,
  decodeSnapshot,
  DEFAULT_SNAPSHOT,
  encodeSnapshot,
  isDefaultSnapshot,
  readConfigLink,
} from './configSnapshot';
import { totalCostsAtom } from './costState';
import {
  additionalMachineSetupState,
  baseMachineSetupState,
} from './nodes/machineSetupState';

const [generalPurpose, computeOptimized] = config.nodeConfig.MachineTypes;

const custom: ConfigSnapshot = {
  v: 3,
  pools: [
    {
      machineType: generalPurpose.value,
      vmSize: generalPurpose.VMSizeOptions[1].value,
      autoscaling: false,
      nodes: 10,
      maxNodes: 10,
      extraVolumeGib: 64,
      loadPercent: 0,
    },
    {
      machineType: computeOptimized.value,
      haZones: null,
      vmSize: computeOptimized.VMSizeOptions[2].value,
      autoscaling: false,
      nodes: 5,
      maxNodes: 5,
      extraVolumeGib: 0,
      loadPercent: 12,
    },
  ],
  storage: { volumes: [128], shares: [160], snapshots: [] },
  redis: ['Standard4'],
  hoursPerMonth: 720,
  conversionRate: 0.8,
};

// The same estimate as a link from before item lists (version 1).
const legacyCustom = {
  pools: custom.pools.map(({ haZones: _, ...pool }) => pool),
  storage: { standardGib: 160, nfsGib: 160, snapshotGib: 0 },
  redisTier: 'Standard4',
  hoursPerMonth: 720,
  conversionRate: 0.8,
} as unknown as ConfigSnapshot;

let store: ReturnType<typeof createStore>;

beforeEach(() => {
  store = createStore();
});

describe('configSnapshotAtom', () => {
  test('reads the default state as DEFAULT_SNAPSHOT', () => {
    expect(store.get(configSnapshotAtom)).toEqual(DEFAULT_SNAPSHOT);
    expect(isDefaultSnapshot(store.get(configSnapshotAtom))).toBe(true);
  });

  test('round-trips a configuration through the atoms', () => {
    store.set(configSnapshotAtom, custom);

    expect(store.get(configSnapshotAtom)).toEqual(custom);
    // Same two-pool estimate as the browser and cost state tests.
    expect(store.get(totalCostsAtom).CU).toBeCloseTo(8335.35, 10);
  });

  test('resets to defaults', () => {
    store.set(configSnapshotAtom, custom);
    store.set(configSnapshotAtom, DEFAULT_SNAPSHOT);

    expect(isDefaultSnapshot(store.get(configSnapshotAtom))).toBe(true);
    expect(store.get(additionalMachineSetupState)).toEqual([]);
  });

  test('sanitizes out-of-range and unknown values', () => {
    store.set(configSnapshotAtom, {
      ...custom,
      pools: [
        { ...custom.pools[0], machineType: computeOptimized.value, nodes: 1 },
        { ...custom.pools[1], vmSize: 'unknown', nodes: 9999 },
      ],
      storage: {
        volumes: [40, -5, 'x', 9999],
        shares: [NaN],
        snapshots: 'nope',
      } as unknown as ConfigSnapshot['storage'],
      redis: ['nope', 'None', 'Standard1', 7] as string[],
      hoursPerMonth: 5000,
    });

    const base = store.get(baseMachineSetupState);
    expect(base.machineType).toBe(generalPurpose);
    expect(base.minAutoscaler).toBe(config.nodeConfig.AutoScalerMin.Min);

    const [extra] = store.get(additionalMachineSetupState);
    expect(extra.VMSize).toBe(computeOptimized.VMSizeOptions[0]);
    expect(extra.minAutoscaler).toBe(config.nodeConfig.AutoScalerMin.Max);

    const snapshot = store.get(configSnapshotAtom);
    expect(snapshot.storage).toEqual({
      // Requested sizes are kept; billing rounds them up to blocks. Entries
      // that are no number are left out.
      volumes: [40, 0, config.Storage.Max],
      shares: [],
      snapshots: [],
    });
    expect(snapshot.redis).toEqual(['Standard1']);
    expect(snapshot.hoursPerMonth).toBe(config.TimeConsumption.Max);
  });

  test('keeps the maximum between the minimum and the upper limit', () => {
    store.set(configSnapshotAtom, {
      ...custom,
      pools: [
        {
          ...custom.pools[0],
          autoscaling: true,
          nodes: 10,
          maxNodes: 4,
          loadPercent: -5,
        },
        {
          ...custom.pools[1],
          autoscaling: true,
          nodes: 2,
          maxNodes: 9999,
          loadPercent: 250,
        },
      ],
    });

    const [base, extra] = store.get(configSnapshotAtom).pools;
    expect(base.maxNodes).toBe(10);
    expect(extra.maxNodes).toBe(config.nodeConfig.AutoScalerMax.Max);
    expect(base.loadPercent).toBe(0);
    expect(extra.loadPercent).toBe(100);
  });

  test('gives links without a maximum the Kyma defaults', () => {
    const legacy = {
      ...custom,
      pools: custom.pools.map(
        ({ maxNodes: _, loadPercent: __, autoscaling: ___, ...pool }) => pool,
      ),
    } as unknown as ConfigSnapshot;
    store.set(configSnapshotAtom, legacy);

    const snapshot = store.get(configSnapshotAtom);
    expect(snapshot.pools.map(({ maxNodes }) => maxNodes)).toEqual([
      config.nodeConfig.AutoScalerMax.Default,
      5,
    ]);
    // No load, so old links keep their total at the minimum.
    expect(snapshot.pools.map(({ loadPercent }) => loadPercent)).toEqual([
      0, 0,
    ]);
    expect(store.get(totalCostsAtom).CU).toBeCloseTo(8335.35, 10);
  });
});

describe('item lists', () => {
  test('keeps at most the item limit of each kind', () => {
    store.set(configSnapshotAtom, {
      ...custom,
      storage: { ...custom.storage, volumes: Array(30).fill(32) },
      redis: Array(30).fill('Standard1'),
    });
    const snapshot = store.get(configSnapshotAtom);
    expect(snapshot.storage.volumes).toHaveLength(config.Storage.MaxItems);
    expect(snapshot.redis).toHaveLength(config.RedisCosts.MaxInstances);
  });
});

describe('links from version 1', () => {
  test('read each total as one item, at the same price', () => {
    store.set(configSnapshotAtom, legacyCustom);

    // The persistent total included the cluster's own free 32 GiB.
    expect(store.get(configSnapshotAtom)).toEqual(custom);
    expect(store.get(totalCostsAtom).CU).toBeCloseTo(8335.35, 10);
  });

  test('read a total within the free block, and no Redis, as nothing', () => {
    store.set(configSnapshotAtom, {
      ...legacyCustom,
      storage: { standardGib: 20, nfsGib: 0, snapshotGib: 33 },
      redisTier: 'None',
    } as unknown as ConfigSnapshot);

    const snapshot = store.get(configSnapshotAtom);
    expect(snapshot.storage).toEqual({
      volumes: [],
      shares: [],
      snapshots: [33],
    });
    expect(snapshot.redis).toEqual([]);
  });

  test('decode, unlike versions this page does not know', () => {
    expect(decodeSnapshot(encodeSnapshot(legacyCustom))).toEqual(legacyCustom);
    expect(
      decodeSnapshot(encodeSnapshot({ ...custom, v: 4 } as never)),
    ).toBeNull();
  });
});

describe('shared placement', () => {
  const [base, extra] = custom.pools;
  test('v2 keeps lists and the old one-node floor without claiming three zones', () => {
    const legacy = {
      ...custom,
      v: 2,
      pools: [
        ...legacyCustom.pools,
        { ...base, nodes: 0, maxNodes: 1, autoscaling: true },
      ],
    };
    const read = readConfigLink(encodeSnapshot(legacy as ConfigSnapshot));
    if (!read.snapshot) throw new Error(read.error);
    store.set(configSnapshotAtom, read.snapshot);
    expect(store.get(configSnapshotAtom)).toEqual({
      ...custom,
      pools: [
        base,
        extra,
        { ...base, haZones: false, nodes: 1, maxNodes: 1, autoscaling: true },
      ],
    });
  });

  test('explicit one and three zones round-trip independently of count', () => {
    const snapshot = {
      ...custom,
      pools: [
        base,
        { ...extra, haZones: false },
        { ...extra, haZones: true },
        { ...extra, haZones: false, nodes: 0, maxNodes: 1, autoscaling: true },
      ],
    };
    store.set(
      configSnapshotAtom,
      readConfigLink(encodeSnapshot(snapshot)).snapshot!,
    );
    expect(store.get(configSnapshotAtom)).toEqual(snapshot);
  });

  test('refuses contradictory placements and invalid ranges before clamping', () => {
    for (const [pool, reason] of [
      [{ haZones: 'false' }, /haZones/],
      [{ haZones: undefined }, /haZones/],
      [{ haZones: true, nodes: 2 }, /three zones/],
      [{ haZones: false, nodes: 0, maxNodes: 0 }, /Maximum nodes/],
      [{ haZones: false, nodes: 0, maxNodes: 1 }, /fixed pool/],
      [{ haZones: false, autoscaling: 'false' }, /autoscaling/],
      [{ haZones: false, nodes: 0.5 }, /Minimum nodes/],
    ] as const) {
      const payload = {
        ...custom,
        pools: [base, { ...extra, ...pool }],
      } as ConfigSnapshot;
      expect(readConfigLink(encodeSnapshot(payload)).error).toMatch(reason);
    }
    expect(
      readConfigLink(
        encodeSnapshot({ ...custom, pools: [{ ...base, haZones: true }] }),
      ).error,
    ).toMatch(/base pool/);
  });
});

describe('scaling mode', () => {
  test('derives the mode from the maximum in links without the flag', () => {
    const withoutFlag = ({
      autoscaling: _,
      ...pool
    }: ConfigSnapshot['pools'][0]) => pool;
    store.set(configSnapshotAtom, {
      ...custom,
      pools: [
        { ...withoutFlag(custom.pools[0]), nodes: 3, maxNodes: 8 },
        withoutFlag(custom.pools[1]),
      ],
    });

    const [base, extra] = store.get(configSnapshotAtom).pools;
    expect(base.autoscaling).toBe(true);
    expect(extra.autoscaling).toBe(false);
  });

  test('keeps an autoscaling pool that has no headroom yet', () => {
    store.set(configSnapshotAtom, {
      ...custom,
      pools: [{ ...custom.pools[0], autoscaling: true, nodes: 4, maxNodes: 4 }],
    });

    const [base] = store.get(configSnapshotAtom).pools;
    expect(base.autoscaling).toBe(true);
    expect(store.get(baseMachineSetupState).autoscaling).toBe(true);
  });

  test('forces a fixed-size pool onto its minimum', () => {
    store.set(configSnapshotAtom, {
      ...custom,
      pools: [
        { ...custom.pools[0], autoscaling: false, nodes: 4, maxNodes: 9 },
      ],
    });

    expect(store.get(configSnapshotAtom).pools[0].maxNodes).toBe(4);
  });
});

describe('encodeSnapshot / decodeSnapshot', () => {
  test('round-trips through a URL-safe string', () => {
    const encoded = encodeSnapshot(custom);

    expect(encoded).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(decodeSnapshot(encoded)).toEqual(custom);
  });

  test('returns null for garbage', () => {
    expect(decodeSnapshot('not base64!')).toBeNull();
    expect(decodeSnapshot(encodeSnapshot(42 as never))).toBeNull();
  });
});
