import { createStore } from 'jotai';
import { beforeEach, describe, expect, test } from 'vite-plus/test';
import {
  configSnapshotAtom,
  DEFAULT_SNAPSHOT,
  isDefaultSnapshot,
} from '../../state/configSnapshot';
import {
  costRangeAtom,
  machineSetupsAtom,
  totalCostsAtom,
} from '../../state/costState';
import { encodeJson } from '../../utils/base64url';
import { provisionParameters } from '../../state/nodes/poolParameters';
import { guidedModulesAtom } from '../../state/nodes/provisioningState';
import {
  backingServicesNote,
  workloadDemand,
  readGuidedLink,
  withPriority,
  decodeAnswers,
  encodeAnswers,
  fitsWithoutScaling,
  guidedPeakNodes,
  GUIDED_LIMITS,
  GuidedAnswers,
  guidedAnswersAtom,
  guidedInSyncAtom,
  guidedPlan,
  guidedSnapshot,
  isExample,
  isUntouched,
  sanitizeAnswers,
  startingAnswers,
  totalMemoryGib,
} from './guidedState';

// 4 + 6 + 8 + 8 = 26 GiB, the largest instance 8 GiB.
const answers: GuidedAnswers = {
  origin: 'cloud-foundry',
  sizing: 'apps',
  apps: [
    { name: 'storefront', instances: 4, memoryMb: 1024 },
    { name: 'orders-api', instances: 3, memoryMb: 2048 },
    { name: 'pricing', instances: 2, memoryMb: 4096 },
    { name: 'batch-worker', instances: 1, memoryMb: 8192 },
  ],
  memoryGib: 24,
  peakFactor: 1,
  loadPercent: 12,
  dataGib: 100,
  modules: 'default',
  services: ['postgresql'],
  redisTier: 'None',
};

let store: ReturnType<typeof createStore>;

beforeEach(() => {
  store = createStore();
});

describe('guidedSnapshot', () => {
  test('sizes one fixed pool and adds the data to the free block', () => {
    const snapshot = guidedSnapshot(answers);

    expect(totalMemoryGib(answers)).toBe(26);
    expect(snapshot.pools).toHaveLength(1);
    expect(snapshot.pools[0]).toMatchObject({
      vmSize: '4 CPU - 16GiB RAM',
      nodes: 3,
      maxNodes: 3,
      extraVolumeGib: 0,
    });
    // The data as one volume; the cluster's own one is not listed.
    expect(snapshot.storage).toEqual({
      volumes: [100],
      shares: [],
      snapshots: [],
    });
    expect(snapshot.redis).toEqual([]);
  });

  test('turns the Redis answer into one cache', () => {
    expect(
      guidedSnapshot({ ...answers, redisTier: 'Standard2' }).redis,
    ).toEqual(['Standard2']);
  });

  test('lets the pool grow at busy times', () => {
    const snapshot = guidedSnapshot({
      ...answers,
      peakFactor: 2,
      loadPercent: 30,
    });

    expect(snapshot.pools[0]).toMatchObject({
      nodes: 3,
      // The same instances twice over, and the 8 GiB ones need a machine each:
      // 54 GiB; a base machine has 13.9 - 3.22 / 3 = 12.83 GiB for them.
      maxNodes: 5,
      loadPercent: 30,
    });
  });

  test('sizes from the total when only that is known', () => {
    const snapshot = guidedSnapshot({
      ...answers,
      sizing: 'total',
      memoryGib: 100,
    });

    // 100 GiB and the 3.22 GiB of modules and cluster services: 8 × 16 GiB
    // and 4 × 32 GiB both cost 32 units an hour, at 13.9 and 29.9 GiB usable
    // per machine; the 16 GiB ones are kept.
    expect(snapshot.pools[0]).toMatchObject({
      vmSize: '4 CPU - 16GiB RAM',
      nodes: 8,
    });
  });

  test('leaves backing services out: they are billed on their own', () => {
    expect(guidedSnapshot({ ...answers, services: [] })).toEqual(
      guidedSnapshot(answers),
    );
  });

  test('asks for no volume when the applications keep no data', () => {
    expect(guidedSnapshot(startingAnswers('new')).storage.volumes).toEqual([]);
  });
});

describe('storage and resilience', () => {
  const small: GuidedAnswers = {
    ...startingAnswers(),
    apps: [
      { name: 'web', instances: 1, memoryMb: 512, volumeGib: 16 },
      { name: 'worker', instances: 4, memoryMb: 1024, volumeGib: 16 },
    ],
    loadPercent: 12,
    peakFactor: 1.5,
  };
  test('rounds each application separately and keeps the unassigned volume first', () => {
    store.set(guidedAnswersAtom, small);
    expect(store.get(configSnapshotAtom).storage.volumes).toEqual([16, 16]);
    expect(store.get(totalCostsAtom).CU).toBeCloseTo(806.4);
    expect(guidedSnapshot({ ...small, dataGib: 33 }).storage.volumes).toEqual([
      33, 16, 16,
    ]);
    expect(
      guidedSnapshot({ ...small, apps: small.apps.slice(1) }).storage.volumes,
    ).toEqual([16]);
  });

  test('keeps the fixed base and sets HA explicitly on a separate application pool', () => {
    const spread = withPriority(startingAnswers(), 'resilience');
    store.set(guidedAnswersAtom, spread);
    expect(store.get(guidedInSyncAtom)).toBe(true);
    expect(store.get(configSnapshotAtom).pools).toMatchObject([
      { nodes: 3, maxNodes: 3, autoscaling: false },
      { nodes: 3, maxNodes: 3, haZones: true },
    ]);
    expect(store.get(totalCostsAtom).CU).toBeCloseTo(1555.2);
    const result = provisionParameters(store.get(machineSetupsAtom), {
      plan: 'aws',
      region: 'eu-central-1',
      name: 'example',
      modules: store.get(guidedModulesAtom),
    });
    expect(result).toMatchObject({
      ok: true,
      parameters: {
        autoScalerMin: 3,
        autoScalerMax: 3,
        additionalWorkerNodePools: [
          { haZones: true, autoScalerMin: 3, autoScalerMax: 3 },
        ],
      },
    });
    store.set(guidedAnswersAtom, withPriority(spread, 'cost'));
    expect(store.get(configSnapshotAtom).pools).toHaveLength(1);
    expect(store.get(totalCostsAtom).CU).toBeCloseTo(777.6);
  });

  test('the HA pool shares the 300-node limit with the three base nodes even at peak', () => {
    const oversizedPeak: GuidedAnswers = {
      ...withPriority(startingAnswers(), 'resilience'),
      apps: [{ name: 'large', instances: 100, vcpus: 32, memoryMb: 1024 }],
      loadPercent: 30,
      peakFactor: 3,
    };
    expect(guidedPlan(oversizedPeak).peak).toEqual({ nodes: 297, fits: false });
    expect(
      guidedSnapshot(oversizedPeak).pools.map((pool) => pool.maxNodes),
    ).toEqual([3, 297]);
  });

  test('raises low copy counts before scaling and never multiplies storage', () => {
    const spread = withPriority(small, 'resilience');
    expect(workloadDemand(small)).toMatchObject({ normal: 5, peak: 8 });
    expect(workloadDemand(spread)).toMatchObject({ normal: 7, peak: 11 });
    expect(spread.modules).toBe('default');
    expect(guidedPlan(spread).usedGib).toBe(5.5);
    expect(guidedSnapshot(spread).storage.volumes).toEqual([16, 16]);
    expect(decodeAnswers(encodeAnswers(spread))).toEqual(spread);
    expect(withPriority(spread, 'cost')).toEqual(small);
  });
});

describe('guidedAnswersAtom', () => {
  test('shared pricing survives sizing changes without a cluster drift warning', () => {
    const pricing = { hoursPerMonth: 168, conversionRate: 0.8 };
    store.set(configSnapshotAtom, { ...DEFAULT_SNAPSHOT, ...pricing });
    store.set(guidedAnswersAtom, answers);
    expect(store.get(configSnapshotAtom)).toMatchObject(pricing);
    store.set(configSnapshotAtom, {
      ...store.get(configSnapshotAtom),
      hoursPerMonth: 37,
    });
    expect(store.get(guidedInSyncAtom)).toBe(true);
    store.set(guidedAnswersAtom, { ...answers, dataGib: 250 });
    expect(store.get(configSnapshotAtom)).toMatchObject({
      hoursPerMonth: 37,
      conversionRate: 0.8,
    });
    store.set(guidedAnswersAtom, null);
    expect(store.get(configSnapshotAtom)).toEqual(DEFAULT_SNAPSHOT);
  });

  test('applies the configuration the answers stand for', () => {
    store.set(guidedAnswersAtom, answers);

    expect(store.get(configSnapshotAtom)).toEqual(guidedSnapshot(answers));
    expect(store.get(guidedInSyncAtom)).toBe(true);
    // 3 × 0.48 CU/h + 4 billed blocks × 0.02 CU/h, × 720 h
    expect(store.get(totalCostsAtom).CU).toBeCloseTo(
      (3 * 0.48 + 4 * 0.02) * 720,
      10,
    );
  });

  test('estimates peaks between the minimum and the maximum', () => {
    store.set(guidedAnswersAtom, {
      ...answers,
      dataGib: 0,
      peakFactor: 2,
      loadPercent: 30,
    });

    const { min, estimated, max } = store.get(costRangeAtom);
    expect(min.CU).toBeCloseTo(3 * 0.48 * 720, 10);
    expect(max.CU).toBeCloseTo(5 * 0.48 * 720, 10);
    // 3 + 2 × 30 % nodes on average
    expect(estimated.CU).toBeCloseTo(3.6 * 0.48 * 720, 10);
  });

  test('returns to the default configuration when cleared', () => {
    store.set(guidedAnswersAtom, answers);
    store.set(guidedAnswersAtom, null);

    expect(store.get(guidedAnswersAtom)).toBeNull();
    expect(isDefaultSnapshot(store.get(configSnapshotAtom))).toBe(true);
  });

  test('notices a configuration changed outside the guided mode', () => {
    store.set(guidedAnswersAtom, answers);
    store.set(configSnapshotAtom, DEFAULT_SNAPSHOT);

    expect(store.get(guidedAnswersAtom)).toEqual(answers);
    expect(store.get(guidedInSyncAtom)).toBe(false);
  });
});

describe('sizing from the answers', () => {
  test('the example fits three small machines, with the modules among them', () => {
    const plan = guidedPlan(startingAnswers('cloud-foundry'));

    expect(plan.nodes).toBe(3);
    expect(plan.vmSize.memoryGib).toBe(8);
    expect(plan.machines[0].parts[0].app).toBe(-1);
    expect(plan.usedGib).toBe(12);
  });

  test('adds the requests of the starting applications', () => {
    expect(totalMemoryGib(startingAnswers('new'))).toBe(2.5);
  });

  test('says when the instances do not fit', () => {
    const plan = guidedPlan({
      ...answers,
      apps: Array.from({ length: GUIDED_LIMITS.apps }, () => ({
        name: 'huge',
        instances: 100,
        memoryMb: 65536,
      })),
    });

    expect(plan.fits).toBe(false);
  });
});

describe('Kyma modules', () => {
  test('use the operator alone for new cost plans and keep legacy defaults', () => {
    expect(startingAnswers().modules).toBe('minimal');
    expect(sanitizeAnswers({})?.modules).toBe('default');
  });

  test('the operator alone keeps more room, and can need fewer machines', () => {
    // Three 5.5 GiB instances: 5.85 GiB are free per 8 GiB machine without
    // Istio, 4.83 with it.
    const three: GuidedAnswers = {
      ...startingAnswers('new'),
      modules: 'default',
      apps: [{ name: 'big', instances: 3, memoryMb: 5632 }],
    };

    expect(guidedPlan(three).vmSize.memoryGib).toBe(16);
    expect(guidedPlan({ ...three, modules: 'minimal' }).vmSize.memoryGib).toBe(
      8,
    );
  });

  test('also size the total path and the busy-time maximum', () => {
    const total: GuidedAnswers = {
      ...startingAnswers('cloud-foundry'),
      sizing: 'total',
      memoryGib: 20,
      peakFactor: 2,
    };

    expect(guidedPlan(total).reservedGib).toBeCloseTo(2.1, 10);
    expect(
      guidedPlan({ ...total, modules: 'minimal' }).reservedGib,
    ).toBeCloseTo(1.6, 10);
    expect(
      guidedPeakNodes({ ...total, modules: 'minimal' }),
    ).toBeLessThanOrEqual(guidedPeakNodes(total));
  });

  test('are only provisioned as a custom list when they are not the default', () => {
    const preview = (modules: GuidedAnswers['modules']) => {
      store.set(guidedAnswersAtom, { ...answers, modules });
      const result = provisionParameters(store.get(machineSetupsAtom), {
        plan: 'aws',
        region: 'us-east-1',
        name: 'guided',
        modules: store.get(guidedModulesAtom),
      });
      if (!result.ok) throw new Error(result.error);
      return result.parameters;
    };
    expect(preview('default')).not.toHaveProperty('modules');
    expect(preview('minimal')).toMatchObject({
      modules: { list: [{ name: 'btp-operator' }] },
    });
    store.set(configSnapshotAtom, DEFAULT_SNAPSHOT);
    expect(store.get(guidedModulesAtom)).toBeUndefined();
  });
});

describe('starting answers', () => {
  test('are an example until they are edited', () => {
    const start = startingAnswers('cloud-foundry');

    expect(isExample(start)).toBe(true);
    expect(
      isExample({
        ...start,
        apps: [{ name: 'mine', instances: 1, memoryMb: 512 }],
      }),
    ).toBe(false);
  });
});

describe('answers in a link', () => {
  test('round-trip through a URL-safe string', () => {
    const encoded = encodeAnswers(answers);

    expect(encoded).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(decodeAnswers(encoded)).toEqual(answers);
  });

  test('keep the module choice, and default to it in older links', () => {
    const minimal: GuidedAnswers = { ...answers, modules: 'minimal' };

    expect(decodeAnswers(encodeAnswers(minimal))?.modules).toBe('minimal');
    const { modules: _modules, ...old } = answers;
    expect(decodeAnswers(encodeAnswers(old as GuidedAnswers))).toEqual(answers);
  });

  test.each([
    [{ v: 3 }, 'version'],
    [{ v: 1, apps: [{ volumeGib: 1 }] }, 'version 2'],
    [{ apps: [{ volumeGib: -1 }] }, 'Storage'],
    [{ apps: [{ volumeGib: 0.5 }] }, 'Storage'],
    [{ apps: [{ volumeGib: GUIDED_LIMITS.volumeGib.max + 1 }] }, 'Storage'],
    [{ apps: [{ volumeGib: 1 }], sizing: 'total' }, 'application list'],
    [
      {
        apps: Array.from({ length: GUIDED_LIMITS.volumes }, () => ({
          volumeGib: 1,
        })),
        dataGib: 20,
      },
      'persistent volumes',
    ],
    [{ apps: [{ instances: 0 }] }, 'instances'],
    [{ apps: [{ vcpus: -1 }] }, 'CPU'],
    [{ apps: [{ instances: { toString: 0 } }] }, 'instances'],
    [{ apps: [{ memoryMb: 99 }] }, 'memory'],
    [{ apps: [null] }, 'applications'],
    [{ priority: 'unknown' }, 'resilience'],
    [{ priority: 'resilience', sizing: 'total' }, 'application list'],
    [{ modules: 'everything' }, 'modules'],
    [{ peakFactor: 3, loadPercent: 0 }, 'peakFactor'],
    [{ loadPercent: 25 }, 'loadPercent'],
    [{ services: ['hana', 'hana'] }, 'backing service'],
    [{ redisTier: 'invalid' }, 'redisTier'],
    [{ dataGib: -1 }, 'dataGib'],
  ] as const)(
    'reject invalid Guided answers %j with a reason',
    (fields, reason) => {
      expect(readGuidedLink(encodeJson({ v: 2, ...fields }))).toEqual({
        answers: null,
        error: expect.stringContaining(reason),
      });
    },
  );
  test('treat peaks at no load as steady', () => {
    const base = { ...answers, loadPercent: 0, peakFactor: 2 };
    expect(sanitizeAnswers(base)?.peakFactor).toBe(1);
    expect(sanitizeAnswers({ ...base, loadPercent: 30 })?.peakFactor).toBe(2);
  });

  test('are kept in range', () => {
    const sanitized = sanitizeAnswers({
      origin: 'somewhere',
      sizing: 'guess',
      apps: [
        { name: 'x'.repeat(200), instances: 9999, memoryMb: 3 },
        'not an application',
      ],
      memoryGib: -5,
      peakFactor: 40,
      loadPercent: 77,
      dataGib: 1e9,
      modules: 'everything',
      services: ['postgresql', 'made-up'],
      redisTier: 'nope',
    });

    expect(sanitized).toEqual({
      origin: 'new',
      sizing: 'apps',
      apps: [
        {
          name: 'x'.repeat(GUIDED_LIMITS.nameLength),
          instances: GUIDED_LIMITS.instances.max,
          memoryMb: 1024,
        },
      ],
      memoryGib: GUIDED_LIMITS.memoryGib.min,
      peakFactor: 1,
      loadPercent: startingAnswers('new').loadPercent,
      dataGib: GUIDED_LIMITS.dataGib.max,
      modules: 'default',
      services: ['postgresql'],
      redisTier: 'None',
    });
    expect(sanitizeAnswers({})).toEqual({
      ...startingAnswers('cloud-foundry'),
      origin: 'new',
      apps: [],
    });
  });

  test('without applications mean none, not the example ones', () => {
    const fromLink = sanitizeAnswers({
      origin: 'cloud-foundry',
      sizing: 'total',
    });
    expect(fromLink?.apps).toEqual([]);
    expect(guidedPlan(fromLink!).nodes).toBeGreaterThanOrEqual(1);
    expect(decodeAnswers('not base64!')).toBeNull();
  });
});

describe('isUntouched', () => {
  test('only the starting answers count as an example estimate', () => {
    const start = startingAnswers('cloud-foundry');
    expect(isUntouched(start)).toBe(true);
    // The app list can stay the example while peaks were answered.
    const withPeaks = { ...start, peakFactor: 2 };
    expect(isExample(withPeaks)).toBe(true);
    expect(isUntouched(withPeaks)).toBe(false);
  });
});

describe('backingServicesNote', () => {
  test('names the usual services when none are known', () => {
    expect(backingServicesNote([])).toContain('such as PostgreSQL');
  });

  test('joins three or more with "and" and lower-cases other services', () => {
    expect(backingServicesNote(['other', 'hana', 'postgresql'])).toBe(
      'Your applications bind to PostgreSQL, SAP HANA Cloud and other services. SAP BTP bills these services separately.',
    );
  });

  test('names the bound services when they are known', () => {
    expect(backingServicesNote(['hana', 'postgresql'])).toBe(
      'Your applications bind to PostgreSQL and SAP HANA Cloud. SAP BTP bills these services separately.',
    );
  });
});

describe('fitsWithoutScaling', () => {
  test('is false for a steady load', () => {
    expect(fitsWithoutScaling(answers)).toBe(false);
  });

  test('is true when the peak needs no more machines than the base', () => {
    // One small instance leaves a machine mostly empty.
    const small: GuidedAnswers = {
      ...startingAnswers('new'),
      apps: [{ name: 'tiny', instances: 1, memoryMb: 512 }],
      peakFactor: 1.5,
    };
    const plan = guidedPlan(small);
    expect(guidedPeakNodes(small, plan)).toBe(plan.nodes);
    expect(fitsWithoutScaling(small)).toBe(true);
  });

  test('is false when the peak adds machines', () => {
    const big: GuidedAnswers = {
      ...startingAnswers('new'),
      sizing: 'total',
      memoryGib: 64,
      peakFactor: 3,
    };
    const plan = guidedPlan(big);
    expect(guidedPeakNodes(big, plan)).toBeGreaterThan(plan.nodes);
    expect(fitsWithoutScaling(big)).toBe(false);
  });
});
