import config from '../../config.json';
import { VMSize } from '../../state/nodes/machineSetupState';

// Use General Purpose machines for both shared and dedicated workloads.
const sizes: VMSize[] = config.nodeConfig.MachineTypes[0].VMSizeOptions;
const { Min: MIN_NODES, Max: MAX_NODES } = config.nodeConfig.AutoScalerMin;
const MAX_PEAK_NODES = config.nodeConfig.AutoScalerMax.Max;

// Which Kyma modules the cluster runs. SAP provisions Istio, API Gateway and
// the SAP BTP Operator by default; none of them is mandatory, and a custom
// list can leave Istio and API Gateway out.
export type KymaModules = 'default' | 'minimal';

// What Kubernetes and Kyma take, in GiB of memory requests, so that
// applications are packed on what is left and not on the nominal memory.
// Sources:
// - SAP Help, "Sizing" (comparison of BTP runtimes): the minimum Kyma cluster
//   is 3 nodes of 2 vCPU / 8 GB, "roughly 40% reserved to run the
//   infrastructure". https://help.sap.com/docs/btp/comparison-btp-runtimes/sizing
// - Gardener, kubelet defaults: kubeReserved memory 1Gi, evictionHard
//   memory.available 100Mi. https://gardener.cloud/docs/gardener/api-reference/core/
// - Kyma Istio module, "Default Istio Configuration": on clusters with at
//   least 5 vCPU and 10 GB (every SAP BTP Kyma cluster) Pilot (istiod) asks
//   512Mi with 2 to 5 replicas, the Ingress Gateway 128Mi with 3 to 10, Istio
//   CNI 512Mi as a DaemonSet on every node. The 192Mi sidecar proxy is not
//   modelled: injection depends on the namespace.
//   https://kyma-project.io/external-content/istio/docs/user/00-15-overview-istio-setup
// - Module controllers: the manager.yaml of each kyma-project repository.
export const SIZING = {
  // On every machine of every pool.
  kubeReservedGib: 1,
  evictionGib: 0.1,
  // Gardener's own agents on each machine (networking, kube-proxy, CSI
  // driver, node exporter ...): an estimate.
  nodeDaemonsGib: 0.5,
  // Istio CNI runs on every machine, when Istio is installed.
  istioCniGib: 0.5,
  // Once per cluster, spread over the machines of the base pool.
  istiodGib: 0.5,
  istiodReplicas: 2,
  ingressGatewayGib: 0.125,
  ingressGatewayReplicas: 3,
  istioControllerGib: 0.0625,
  apiGatewayControllerGib: 0.125,
  btpManagerGib: 0.03125,
  // The SAP BTP service operator btp-manager installs: an estimate.
  btpOperatorGib: 0.125,
  // What Gardener runs in kube-system (CoreDNS, metrics server, VPN ...): an
  // estimate, calibrated so that the minimum cluster keeps about 40 % for the
  // infrastructure, as SAP documents.
  clusterServicesGib: 1.5,
};

// The Kyma modules' own pods, together, per cluster.
export function kymaModulesGib(modules: KymaModules = 'default'): number {
  const operator = SIZING.btpManagerGib + SIZING.btpOperatorGib;
  if (modules === 'minimal') return operator;
  return (
    SIZING.istiodGib * SIZING.istiodReplicas +
    SIZING.ingressGatewayGib * SIZING.ingressGatewayReplicas +
    SIZING.istioControllerGib +
    SIZING.apiGatewayControllerGib +
    operator
  );
}

// What runs once per cluster, spread evenly over the base pool's machines:
// the Kyma modules and the cluster services.
export const clusterBandGib = (modules: KymaModules = 'default') =>
  kymaModulesGib(modules) + SIZING.clusterServicesGib;

// Stands in for the Kyma modules and cluster services where an application
// index is expected.
export const KYMA_APP = -1;

// What every machine keeps for Kubernetes, the system and, with Istio, its
// CNI: the same on any machine size.
export const reservedGib = (modules: KymaModules = 'default') =>
  SIZING.kubeReservedGib +
  SIZING.evictionGib +
  SIZING.nodeDaemonsGib +
  (modules === 'default' ? SIZING.istioCniGib : 0);

// Everything a cluster of `nodes` machines keeps before the first application.
export const clusterReservedGib = (
  nodes: number,
  modules: KymaModules = 'default',
) => nodes * reservedGib(modules) + clusterBandGib(modules);

// What one machine leaves for pods.
export const allocatableGib = (
  machineGib: number,
  modules: KymaModules = 'default',
) => machineGib - reservedGib(modules);

export const LARGEST_MACHINE_GIB = Math.max(
  ...sizes.map(({ memoryGib }) => memoryGib),
);
export const MAX_CLUSTER_MEMORY_GIB = MAX_NODES * LARGEST_MACHINE_GIB;

// Illustrate Kyma's three-zone base pool within one supported region.
export const ZONES = 3;
export const zoneForNode = (index: number) => index % ZONES;
export const plannedCopies = (requested: number, spread: boolean) =>
  spread ? Math.max(ZONES, requested) : requested;
export const copiesAtPeak = (copies: number, factor: number) =>
  Math.ceil(copies * factor);

// One running instance of an application.
export interface Instance {
  // Index of the application in the list it came from; KYMA_APP for the
  // Kyma modules.
  app: number;
  gib: number;
  zone?: number;
  vcpus?: number;
}

// Reserve a copy in each zone before packing any additional copies.
export function appInstances(
  app: number,
  gib: number,
  count: number,
  spread: boolean,
  vcpus?: number,
): Instance[] {
  const length = plannedCopies(count, spread);
  return Array.from({ length }, (_, i) => ({
    app,
    gib,
    vcpus,
    ...(spread && i < ZONES && { zone: i }),
  }));
}

// The instances of one application that share a machine.
export interface MachinePart {
  app: number;
  gib: number;
  count: number;
}

export interface Machine {
  // What is placed on it, the Kyma modules included.
  usedGib: number;
  parts: MachinePart[];
}

// A planning allowance for Kubernetes, system agents and variability.
// This is an estimator assumption, independent of node prices.
export const CPU_RESERVE_PERCENT = 20;
export const availableCpu = (vcpus: number) =>
  vcpus * (1 - CPU_RESERVE_PERCENT / 100);

export interface ClusterPlan {
  // Cluster-wide services are on the base pool even with a dedicated app pool.
  servicesGib: number;
  vmSize: VMSize;
  nodes: number;
  // What the cluster provides and what the applications take of it.
  memoryGib: number;
  vcpus: number;
  // The applications alone, without the Kyma modules.
  usedGib: number;
  // Per machine: what the system keeps, and what is left for pods.
  reservedGib: number;
  allocatableGib: number;
  // What runs where, one entry per machine.
  machines: Machine[];
  // False when not even the largest cluster holds everything.
  fits: boolean;
}

// Float sums of sizes like 0.125 GiB must not turn "fits exactly" into "no".
const EPSILON = 1e-9;

const price = ({ vmSize, nodes }: { vmSize: VMSize; nodes: number }) =>
  nodes * vmSize.computeUnits;

// Rank requests by the resource that takes the larger share of a
// General Purpose machine. Zone-bound instances get first choice.
const gibPerCpu = sizes[0].memoryGib / sizes[0].vcpus;
const footprint = (item: Instance) =>
  Math.max(item.gib, (item.vcpus ?? 0) * gibPerCpu);
const largestFirst = (instances: Instance[]) =>
  instances.toSorted(
    (a, b) =>
      Number(a.zone === undefined) - Number(b.zone === undefined) ||
      footprint(b) - footprint(a),
  );

// Each instance needs one node. Multiple instances can share a node.
function packInstances(
  ordered: Instance[],
  free: number[],
  cpuPerNode: number,
  placed?: Instance[][],
): boolean {
  const cpu = Array<number>(free.length).fill(cpuPerNode);
  let fits = true;
  for (const instance of ordered) {
    const index = free.findIndex(
      (room, node) =>
        room + EPSILON >= instance.gib &&
        cpu[node] + EPSILON >= (instance.vcpus ?? 0) &&
        (instance.zone === undefined || zoneForNode(node) === instance.zone),
    );
    if (index === -1) {
      // Only a partial illustration of the largest cluster needs to continue.
      if (!placed) return false;
      fits = false;
      continue;
    }
    free[index] -= instance.gib;
    cpu[index] -= instance.vcpus ?? 0;
    placed?.[index].push(instance);
  }
  return fits;
}

// All instances of an application have the same memory request.
function byApplication(instances: Instance[]): MachinePart[] {
  const apps = new Map<number, MachinePart>();
  for (const { app, gib } of instances) {
    const entry = apps.get(app) ?? { app, gib, count: 0 };
    entry.count += 1;
    apps.set(app, entry);
  }
  return [...apps.values()];
}

function layout(
  ordered: Instance[],
  nodes: number,
  room: number,
  cpuPerNode: number,
) {
  // Keep each app together when the chosen nodes allow it. Otherwise
  // illustrate the same first fit that sized the cluster.
  const apps = byApplication(ordered);
  if (
    !ordered.some(({ zone, vcpus }) => zone !== undefined || vcpus) &&
    apps.length <= nodes &&
    apps.every(({ gib, count }) => gib * count <= room + EPSILON)
  ) {
    const parts = Array.from({ length: nodes }, (_, i) =>
      apps[i] ? [apps[i]] : [],
    );
    return { parts, fits: true };
  }
  const placed = Array.from({ length: nodes }, (): Instance[] => []);
  const fits = packInstances(
    ordered,
    Array(nodes).fill(room),
    cpuPerNode,
    placed,
  );
  return { parts: placed.map(byApplication), fits };
}

// Machine usage already includes its share of Kyma modules and services.
export function spareMemoryGib(cluster: ClusterPlan): number {
  return cluster.machines.reduce(
    (sum, { usedGib }) => sum + Math.max(0, cluster.allocatableGib - usedGib),
    0,
  );
}

// The applications placed on `nodes` machines of one size, with the Kyma
// modules and cluster services spread evenly beneath them.
function plan(
  vmSize: VMSize,
  nodes: number,
  ordered: Instance[],
  modules: KymaModules,
  servicesGib: number,
): ClusterPlan {
  const allocatable = allocatableGib(vmSize.memoryGib, modules);
  const modulesGib = servicesGib / nodes;
  const { parts, fits } = layout(
    ordered,
    nodes,
    allocatable - modulesGib,
    availableCpu(vmSize.vcpus),
  );
  const appMemory = parts.map((items) =>
    items.reduce((sum, { count, gib }) => sum + count * gib, 0),
  );
  return {
    servicesGib,
    vmSize,
    nodes,
    memoryGib: nodes * vmSize.memoryGib,
    vcpus: nodes * vmSize.vcpus,
    usedGib: appMemory.reduce((sum, gib) => sum + gib, 0),
    reservedGib: reservedGib(modules),
    allocatableGib: allocatable,
    machines: parts.map((items, index) => ({
      usedGib: modulesGib + appMemory[index],
      parts: modulesGib
        ? [{ app: KYMA_APP, gib: modulesGib, count: 1 }, ...items]
        : items,
    })),
    fits,
  };
}

// The cheaper of two clusters; at the same price, the one with more memory.
const cheaper = <T extends { vmSize: VMSize; nodes: number }>(
  chosen: T,
  candidate: T,
) => {
  const saving = price(chosen) - price(candidate);
  const moreMemory =
    candidate.nodes * candidate.vmSize.memoryGib >
    chosen.nodes * chosen.vmSize.memoryGib;
  return saving > 0 || (saving === 0 && moreMemory) ? candidate : chosen;
};

// The cheapest cluster that holds every instance, with the Kyma modules
// and cluster services spread over its machines. When two cost the same, the one with more memory.
export function planForInstances(
  instances: Instance[],
  modules: KymaModules = 'default',
  pool: 'base' | 'workload' = 'base',
): ClusterPlan {
  const servicesGib = pool === 'base' ? clusterBandGib(modules) : 0;
  const limit = MAX_NODES - (pool === 'workload' ? MIN_NODES : 0);
  const ordered = largestFirst(instances);
  const largest = Math.max(0, ...ordered.map(({ gib }) => gib));
  const required = ordered.reduce((sum, item) => sum + item.gib, 0);

  const requestedCpu = ordered.reduce(
    (sum, item) => sum + (item.vcpus ?? 0),
    0,
  );
  const candidates = sizes.flatMap((vmSize) => {
    const cpu = availableCpu(vmSize.vcpus);
    if (ordered.some((item) => (item.vcpus ?? 0) > cpu + EPSILON)) return [];
    const allocatable = allocatableGib(vmSize.memoryGib, modules);
    for (let nodes = MIN_NODES; nodes <= limit; nodes++) {
      if (cpu * nodes + EPSILON < requestedCpu) continue;
      const room = allocatable - servicesGib / nodes;
      if (room + EPSILON < largest || room * nodes + EPSILON < required)
        continue;
      if (packInstances(ordered, Array(nodes).fill(room), cpu))
        return [{ vmSize, nodes }];
    }
    return [];
  });

  // More than any cluster can hold: the largest one there is, as full as it
  // gets.
  if (candidates.length === 0) {
    return plan(sizes[sizes.length - 1], limit, ordered, modules, servicesGib);
  }

  const best = candidates.reduce(cheaper);
  return plan(best.vmSize, best.nodes, ordered, modules, servicesGib);
}

// The same instances with more of them at busy times: how many machines of
// the same size that takes. It is the demand that grows, not the machine
// count, so a cluster with room to spare does not grow at all. The Kyma
// modules and cluster services stay on the base machines, as they are; machines the autoscaler adds
// run applications only.
export function peakCapacity(
  instances: Instance[],
  base: ClusterPlan,
  peakFactor: number,
  modules: KymaModules = 'default',
) {
  const scaled = largestFirst([
    ...instances,
    ...byApplication(instances).flatMap(({ app, gib, count }) => {
      const vcpus = instances.find((item) => item.app === app)?.vcpus;
      return Array.from(
        { length: copiesAtPeak(count, peakFactor) - count },
        () => ({ app, gib, vcpus }),
      );
    }),
  ]);
  const allocatable = allocatableGib(base.vmSize.memoryGib, modules);
  const baseRoom = allocatable - base.servicesGib / base.nodes;
  const cpu = availableCpu(base.vmSize.vcpus);
  const requestedCpu = scaled.reduce((sum, item) => sum + (item.vcpus ?? 0), 0);
  const required = scaled.reduce((sum, item) => sum + item.gib, 0);
  // A separate pool has no cluster-wide services and shares the cluster
  // limit with the fixed Kyma base nodes.
  const limit = MAX_PEAK_NODES - (base.servicesGib === 0 ? MIN_NODES : 0);
  for (let total = base.nodes; total <= limit; total++) {
    if (
      total * allocatable - base.servicesGib + EPSILON < required ||
      total * cpu + EPSILON < requestedCpu
    )
      continue;
    const rooms = Array.from({ length: total }, (_, index) =>
      index < base.nodes ? baseRoom : allocatable,
    );
    if (packInstances(scaled, rooms, cpu)) return { nodes: total, fits: true };
  }
  return { nodes: limit, fits: false };
}

export function peakMachines(...args: Parameters<typeof peakCapacity>): number {
  return peakCapacity(...args).nodes;
}

// When only the total is known: memory that can be cut to fit any machine.
export function planForTotal(
  memoryGib: number,
  modules: KymaModules = 'default',
): ClusterPlan {
  const apps = Math.max(0, memoryGib);
  const band = clusterBandGib(modules);
  const needed = apps + band;
  const candidates = sizes
    .map((vmSize) => ({
      vmSize,
      nodes: Math.max(
        MIN_NODES,
        Math.ceil(needed / allocatableGib(vmSize.memoryGib, modules)),
      ),
    }))
    .filter(({ nodes }) => nodes <= MAX_NODES);
  const best =
    candidates.length === 0
      ? { vmSize: sizes[sizes.length - 1], nodes: MAX_NODES }
      : candidates.reduce(cheaper);

  const room = allocatableGib(best.vmSize.memoryGib, modules);
  const capacity = best.nodes * room;
  const placed = Math.min(needed, capacity);
  // The modules are spread evenly and the applications fill every machine to
  // the same level beside them.
  const placedApps = Math.max(0, placed - band);
  const modulesEach = band / best.nodes;
  const appsEach = placedApps / best.nodes;

  return {
    servicesGib: band,
    vmSize: best.vmSize,
    nodes: best.nodes,
    memoryGib: best.nodes * best.vmSize.memoryGib,
    vcpus: best.nodes * best.vmSize.vcpus,
    usedGib: placedApps,
    reservedGib: reservedGib(modules),
    allocatableGib: room,
    machines: Array.from({ length: best.nodes }, () => ({
      usedGib: modulesEach + appsEach,
      parts: [
        { app: KYMA_APP, gib: modulesEach, count: 1 },
        ...(appsEach > EPSILON ? [{ app: 0, gib: appsEach, count: 1 }] : []),
      ],
    })),
    fits: needed <= capacity + EPSILON,
  };
}

// For the total path: machines at busy times, from the total alone. The
// modules total stays the same wherever they run.
export function peakCapacityForTotal(
  memoryGib: number,
  base: ClusterPlan,
  peakFactor: number,
  modules: KymaModules = 'default',
) {
  const needed = memoryGib * peakFactor + clusterBandGib(modules);
  const count = Math.max(base.nodes, Math.ceil(needed / base.allocatableGib));
  return {
    nodes: Math.min(MAX_PEAK_NODES, count),
    fits: count <= MAX_PEAK_NODES,
  };
}
