import { describe, expect, test } from 'vite-plus/test';
import config from '../../config.json';
import {
  allocatableGib,
  appInstances,
  zoneForNode,
  Instance,
  KYMA_APP,
  clusterBandGib,
  clusterReservedGib,
  kymaModulesGib,
  MAX_CLUSTER_MEMORY_GIB,
  peakMachines,
  planForInstances,
  planForTotal,
  reservedGib,
  SIZING,
  spareMemoryGib,
} from './planCluster';

const sizes = config.nodeConfig.MachineTypes[0].VMSizeOptions;
const { Min: MIN_NODES, Max: MAX_NODES } = config.nodeConfig.AutoScalerMin;

// `count` instances of `gib` each, for application number `app`.
const instances = (app: number, count: number, gib: number): Instance[] =>
  Array.from({ length: count }, () => ({ app, gib }));

const shape = ({
  nodes,
  vmSize,
}: {
  nodes: number;
  vmSize: { memoryGib: number };
}) => `${nodes} × ${vmSize.memoryGib} GiB`;

test('CPU limits constrain both initial packing and peak nodes independently of memory', () => {
  const small = appInstances(0, 0.5, 3, false, 0.25);
  const busy = appInstances(0, 0.5, 3, false, 1);
  const big = appInstances(0, 0.5, 1, false, 2);
  expect(planForInstances(small).vmSize.vcpus).toBe(2);
  expect(peakMachines(small, planForInstances(small), 2)).toBe(3);
  expect(peakMachines(busy, planForInstances(busy), 2)).toBe(6);
  expect(planForInstances(big).vmSize.vcpus).toBe(4);
  expect(planForInstances(busy, 'default', 'workload').servicesGib).toBe(0);
});

test('places one copy of each protected app in every zone before packing extras', () => {
  const protectedApps = [
    ...appInstances(0, 4, 1, true),
    ...appInstances(1, 1, 6, true),
  ];
  const cluster = planForInstances(protectedApps);
  expect(cluster.fits).toBe(true);
  expect(cluster.usedGib).toBe(18);
  for (const app of [0, 1]) {
    const zones = cluster.machines.flatMap(({ parts }, index) =>
      parts.some((part) => part.app === app) ? [zoneForNode(index)] : [],
    );
    expect(new Set(zones)).toEqual(new Set([0, 1, 2]));
  }
  expect(peakMachines(protectedApps, cluster, 3)).toBeGreaterThan(
    cluster.nodes,
  );
});

describe('reserved memory', () => {
  test('is the same on every machine: kubelet, eviction, agents, Istio CNI', () => {
    // 1 (Gardener kubeReserved) + 0.1 (eviction) + 0.5 (node agents)
    // + 0.5 (Istio CNI)
    expect(reservedGib()).toBeCloseTo(2.1, 10);
    expect(allocatableGib(8)).toBeCloseTo(5.9, 10);
    expect(allocatableGib(16)).toBeCloseTo(13.9, 10);
    expect(allocatableGib(256)).toBeCloseTo(253.9, 10);
  });

  test('is lighter without Istio, which runs its CNI on every machine', () => {
    expect(reservedGib('minimal')).toBeCloseTo(1.6, 10);
    expect(allocatableGib(8, 'minimal')).toBeCloseTo(6.4, 10);
  });

  test('is a small share of a large machine', () => {
    expect(reservedGib() / 64).toBeLessThan(reservedGib() / 8);
  });
});

describe('Kyma modules and cluster services', () => {
  test('are built from the documented figures', () => {
    // istiod 2 x 0.5, ingress gateway 3 x 0.125, controllers (istio 64Mi,
    // API Gateway 128Mi, btp-manager 32Mi, SAP BTP operator 128Mi)
    expect(kymaModulesGib()).toBeCloseTo(1 + 0.375 + 0.34375, 10);
    expect(kymaModulesGib('minimal')).toBeCloseTo(0.15625, 10);
    expect(clusterBandGib()).toBeCloseTo(kymaModulesGib() + 1.5, 10);
    expect(clusterBandGib('minimal')).toBeCloseTo(0.15625 + 1.5, 10);
  });

  test('keep about 40% of the minimum cluster, as SAP documents', () => {
    // SAP Help, Sizing: 3 nodes of 8 GB, "roughly 40% reserved".
    const share = clusterReservedGib(MIN_NODES) / (MIN_NODES * 8);

    expect(share).toBeGreaterThan(0.35);
    expect(share).toBeLessThan(0.45);
    expect(clusterReservedGib(MIN_NODES)).toBeCloseTo(
      MIN_NODES * (SIZING.kubeReservedGib + 0.1 + 0.5 + 0.5) +
        kymaModulesGib() +
        SIZING.clusterServicesGib,
      10,
    );
  });
});

describe('planForInstances', () => {
  test('never goes below the smallest cluster Kyma runs', () => {
    expect(shape(planForInstances([]))).toBe('3 × 8 GiB');
    expect(shape(planForInstances(instances(0, 1, 0.5)))).toBe('3 × 8 GiB');
  });

  test('places every instance on a machine that holds it', () => {
    const plan = planForInstances([
      ...instances(0, 2, 1),
      ...instances(1, 3, 2),
      ...instances(2, 1, 4),
    ]);

    expect(shape(plan)).toBe('3 × 8 GiB');
    expect(plan.fits).toBe(true);
    // The applications ask for 12 GiB; the modules and cluster services come
    // on top, a third of them on each machine (4.83 GiB left for pods).
    expect(plan.usedGib).toBeCloseTo(12, 10);
    expect(plan.machines).toHaveLength(3);
    for (const machine of plan.machines) {
      expect(machine.usedGib).toBeLessThanOrEqual(plan.allocatableGib + 1e-9);
    }
    const placed = plan.machines
      .flatMap(({ parts }) => parts)
      .filter(({ app }) => app !== KYMA_APP)
      .reduce((sum, { count }) => sum + count, 0);
    expect(placed).toBe(6);
  });

  test('keeps each application on one node when the chosen nodes allow it', () => {
    const plan = planForInstances([
      ...instances(0, 2, 1),
      ...instances(1, 2, 1),
      ...instances(2, 1, 1),
    ]);
    expect(shape(plan)).toBe('3 × 8 GiB');
    expect(plan.machines.map(({ parts }) => parts.slice(1))).toEqual([
      [{ app: 0, gib: 1, count: 2 }],
      [{ app: 1, gib: 1, count: 2 }],
      [{ app: 2, gib: 1, count: 1 }],
    ]);
  });

  test('splits an application across nodes only between whole instances', () => {
    const plan = planForInstances(instances(0, 3, 2));

    expect(
      plan.machines.map(
        ({ parts }) => parts.find(({ app }) => app === 0)?.count ?? 0,
      ),
    ).toEqual([2, 1, 0]);
    expect(plan.usedGib).toBe(6);
    expect(spareMemoryGib(plan)).toBeCloseTo(8.48125);
  });

  test('shares nodes without growing the cluster to separate applications', () => {
    const plan = planForInstances(
      Array.from({ length: 4 }, (_, app) => ({ app, gib: 1 })),
    );
    expect(shape(plan)).toBe('3 × 8 GiB');
    expect(plan.fits).toBe(true);
    expect(plan.usedGib).toBe(4);
  });

  test('spare memory across nodes cannot be pooled for one more instance', () => {
    const apps = [
      ...instances(0, 2, 1),
      ...instances(1, 3, 2),
      ...instances(2, 1, 4),
    ];
    const plan = planForInstances(apps);
    expect(spareMemoryGib(plan)).toBeCloseTo(2.48125);
    for (const machine of plan.machines) {
      expect(plan.allocatableGib - machine.usedGib).toBeLessThan(1);
    }
    expect(shape(planForInstances([...apps, { app: 0, gib: 1 }]))).toBe(
      '3 × 16 GiB',
    );
  });

  test('picks machines large enough for the largest instance', () => {
    // A 6 GiB instance does not fit what an 8 GiB machine leaves (5.9 GiB
    // minus its share of the modules and cluster services).
    const plan = planForInstances(instances(0, 1, 6));

    expect(shape(plan)).toBe('3 × 16 GiB');
  });

  test('counts machines by what fits, not by the total', () => {
    // 4 × 3 GiB is 12 GiB, but an 8 GiB machine leaves 5.9 GiB minus its
    // share of the band (3.22 / n), so it holds one 3 GiB instance and not
    // two: 4 machines (5.1 GiB each). 4 × 8 GiB (12 units an hour) ties with
    // 3 × 16 GiB, which holds more.
    const plan = planForInstances(instances(0, 4, 3));

    expect(shape(plan)).toBe('3 × 16 GiB');
    expect(plan.fits).toBe(true);
  });

  test('picks the cheapest cluster', () => {
    // 30 × 1 GiB: 6 × 8 GiB cost 18 units an hour, 3 × 16 GiB (12.8 usable
    // each) hold them for 12.
    expect(shape(planForInstances(instances(0, 30, 1)))).toBe('3 × 16 GiB');
    // 64 × 1 GiB: 5 × 16 GiB (13.26 usable each, 13 instances) cost 20 units
    // an hour, 3 × 32 GiB 24, 13 × 8 GiB 39.
    expect(shape(planForInstances(instances(0, 64, 1)))).toBe('5 × 16 GiB');
  });

  test('says when not even the largest cluster holds everything', () => {
    // At most three 64 GiB instances fit one 256 GiB machine.
    const plan = planForInstances(instances(0, MAX_NODES * 3 + 1, 64));

    expect(plan.nodes).toBe(MAX_NODES);
    expect(plan.vmSize).toBe(sizes[sizes.length - 1]);
    expect(plan.fits).toBe(false);
  });
});

describe('Kyma modules', () => {
  test('are spread evenly over every machine as their own part', () => {
    const plan = planForInstances(instances(0, 2, 1));
    const modules = plan.machines.map(({ parts }) =>
      parts.filter(({ app }) => app === KYMA_APP),
    );

    for (const parts of modules) {
      expect(parts).toEqual([
        { app: KYMA_APP, gib: clusterBandGib() / plan.nodes, count: 1 },
      ]);
    }
    expect(modules.flat().reduce((sum, { gib }) => sum + gib, 0)).toBeCloseTo(
      clusterBandGib(),
      10,
    );
    for (const machine of plan.machines) {
      expect(machine.parts[0].app).toBe(KYMA_APP);
    }
    // The applications' own total does not include them.
    expect(plan.usedGib).toBeCloseTo(2, 10);
    // A machine's used memory is its modules share and its applications.
    expect(
      plan.machines.reduce((sum, { usedGib }) => sum + usedGib, 0),
    ).toBeCloseTo(2 + clusterBandGib(), 10);
  });

  test('can tip a cluster over into more machines', () => {
    // 5.9 GiB are free on an 8 GiB machine; on 3 machines the band takes
    // 1.07 GiB of each, leaving 4.83: one 3 GiB instance each, two do not
    // fit. Three instances fit 3 machines, a fourth does not.
    expect(shape(planForInstances(instances(0, 3, 3)))).toBe('3 × 8 GiB');
    expect(shape(planForInstances(instances(0, 4, 3)))).toBe('3 × 16 GiB');
  });

  test('do not fit a machine without room for them', () => {
    const plan = planForInstances(instances(0, 6, 5.5));

    // Five-and-a-half fits an 8 GiB machine (5.9) only when it carries
    // almost none of the band; the cheaper 3 × 16 GiB cluster holds two on
    // each.
    expect(plan.fits).toBe(true);
    expect(
      plan.machines.every(({ usedGib }) => usedGib <= plan.allocatableGib),
    ).toBe(true);
  });

  test('only the SAP BTP Operator leaves more room on every machine', () => {
    const minimal = planForInstances(instances(0, 3, 5.5), 'minimal');
    const full = planForInstances(instances(0, 3, 5.5));

    // 6.4 - 1.66 / 3 = 5.85 GiB fit 5.5 on 8 GiB machines; with Istio only
    // 4.83 are left, so the default cluster needs 16 GiB machines.
    expect(shape(minimal)).toBe('3 × 8 GiB');
    expect(shape(full)).toBe('3 × 16 GiB');
    expect(minimal.reservedGib).toBeCloseTo(1.6, 10);
    expect(minimal.allocatableGib).toBeCloseTo(6.4, 10);
    expect(minimal.machines[0].parts[0]).toEqual({
      app: KYMA_APP,
      gib: clusterBandGib('minimal') / 3,
      count: 1,
    });
  });
});

describe('peakMachines', () => {
  const base = (list: Instance[]) => planForInstances(list);

  test('scales the demand, not the machine count', () => {
    // 3 × 1 GiB has room to double on 3 machines of 8 GiB.
    const list = instances(0, 3, 1);
    expect(peakMachines(list, base(list), 2)).toBe(3);
    expect(peakMachines(list, base(list), 1.5)).toBe(3);
  });

  test('adds machines once the extra instances no longer fit', () => {
    // 12 × 2 GiB on 3 × 16 GiB machines; at 2× that is 24 instances. A base
    // machine has 13.9 - 3.22 / 3 = 12.83 GiB for them: six 2 GiB instances,
    // so 18 on the base. The other 6 go on added machines, which carry no
    // band and hold six each (13.9 GiB): one more machine.
    const list = instances(0, 12, 2);
    const plan = base(list);
    expect(shape(plan)).toBe('3 × 16 GiB');

    expect(peakMachines(list, plan, 2)).toBe(4);
    expect(peakMachines(instances(0, 13, 2), plan, 2)).toBe(5);
  });

  test('never goes below the base or above the autoscaler maximum', () => {
    const list = instances(0, 3, 1);
    expect(peakMachines(list, base(list), 1)).toBe(3);
    expect(
      peakMachines(instances(0, 100, 64), base(instances(0, 100, 64)), 3),
    ).toBeLessThanOrEqual(config.nodeConfig.AutoScalerMax.Max);
  });
});

describe('planForTotal', () => {
  test('covers the memory asked for', () => {
    for (const memoryGib of [1, 24, 25, 48, 49, 100, 1000, 20000]) {
      const plan = planForTotal(memoryGib);
      expect(plan.memoryGib).toBeGreaterThanOrEqual(memoryGib);
      expect(plan.nodes * plan.allocatableGib).toBeGreaterThanOrEqual(
        memoryGib + clusterBandGib(),
      );
      expect(plan.usedGib).toBeCloseTo(memoryGib, 10);
      expect(plan.nodes).toBeGreaterThanOrEqual(MIN_NODES);
      expect(plan.nodes).toBeLessThanOrEqual(MAX_NODES);
      expect(plan.fits).toBe(true);
    }
  });

  test('prefers more memory at the same price', () => {
    // 25 + 3.22 GiB: 5 × 8 GiB (15 units) against 3 × 16 GiB (12, 41.7 usable).
    expect(shape(planForTotal(25))).toBe('3 × 16 GiB');
  });

  test('draws the modules on every machine, all at the same level', () => {
    const plan = planForTotal(10);

    for (const machine of plan.machines) {
      expect(machine.parts[0]).toMatchObject({
        app: KYMA_APP,
        gib: clusterBandGib() / plan.nodes,
      });
      expect(machine.usedGib).toBeCloseTo(
        (10 + clusterBandGib()) / plan.nodes,
        10,
      );
    }
    expect(
      plan.machines.reduce((sum, { usedGib }) => sum + usedGib, 0),
    ).toBeCloseTo(10 + clusterBandGib(), 10);
  });

  test('gives the largest cluster when nothing covers the memory', () => {
    const plan = planForTotal(MAX_CLUSTER_MEMORY_GIB + 1);

    expect(plan.nodes).toBe(MAX_NODES);
    expect(plan.fits).toBe(false);
  });
});

describe('spareMemoryGib', () => {
  test('deducts the chosen modules once, even when only total memory is known', () => {
    const plan = planForTotal(12, 'minimal');
    expect(spareMemoryGib(plan)).toBeCloseTo(
      plan.memoryGib - clusterReservedGib(plan.nodes, 'minimal') - 12,
    );
  });
});
