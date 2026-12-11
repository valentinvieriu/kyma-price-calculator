import config from '../../config.json';
import { VMSize } from '../../state/nodes/machineSetupState';

// The guided mode sizes one pool of General Purpose machines, the type every
// base pool runs.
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

// One running instance of an application.
export interface Instance {
  // Index of the application in the list it came from; KYMA_APP for the
  // Kyma modules.
  app: number;
  gib: number;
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

export interface ClusterPlan {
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

const largestFirst = (instances: Instance[]) =>
  instances.toSorted((a, b) => b.gib - a.gib);

// First fit: whether the instances, in the order given, fit onto machines with
// these rooms. Each instance has to fit on one machine as a whole; an
// application cannot be split across two.
export function fitsOn(ordered: Instance[], rooms: number[]): boolean {
  const free = [...rooms];
  for (const { gib } of ordered) {
    const index = free.findIndex((room) => room + EPSILON >= gib);
    if (index === -1) return false;
    free[index] -= gib;
  }
  return true;
}

// Puts every instance on a machine. Spread out when that works: each onto a
// machine that has the fewest copies of its application, then the most room,
// which is roughly what Kubernetes does. Packed tightly otherwise, the way the
// machines were counted, so everything that can fit does.
function place(ordered: Instance[], roomGib: number, nodes: number) {
  const attempt = (spread: boolean) => {
    const machines = Array.from({ length: nodes }, () => ({
      free: roomGib,
      parts: new Map<number, MachinePart>(),
    }));
    let fits = true;

    for (const { app, gib } of ordered) {
      const roomy = machines.filter(({ free }) => free + EPSILON >= gib);
      if (roomy.length === 0) {
        fits = false;
        continue;
      }
      const copies = (machine: (typeof machines)[number]) =>
        machine.parts.get(app)?.count ?? 0;
      const target = spread
        ? roomy.reduce((best, machine) =>
            copies(machine) < copies(best) ||
            (copies(machine) === copies(best) && machine.free > best.free)
              ? machine
              : best,
          )
        : roomy[0];
      target.free -= gib;
      const part = target.parts.get(app) ?? { app, gib, count: 0 };
      part.count += 1;
      target.parts.set(app, part);
    }

    return {
      fits,
      machines: machines.map(({ free, parts }) => ({
        usedGib: roomGib - free,
        // The modules at the bottom, then the applications in list order.
        parts: [...parts.values()].toSorted((a, b) => a.app - b.app),
      })),
    };
  };

  const spread = attempt(true);
  return spread.fits ? spread : attempt(false);
}

// The applications placed on `nodes` machines of one size, with the Kyma
// modules and cluster services spread evenly beneath them.
function plan(
  vmSize: VMSize,
  nodes: number,
  ordered: Instance[],
  modules: KymaModules,
): ClusterPlan {
  const allocatable = allocatableGib(vmSize.memoryGib, modules);
  const modulesGib = clusterBandGib(modules) / nodes;
  const { machines, fits } = place(ordered, allocatable - modulesGib, nodes);
  const apps = machines.reduce((sum, { usedGib }) => sum + usedGib, 0);
  return {
    vmSize,
    nodes,
    memoryGib: nodes * vmSize.memoryGib,
    vcpus: nodes * vmSize.vcpus,
    usedGib: apps,
    reservedGib: reservedGib(modules),
    allocatableGib: allocatable,
    machines: machines.map(({ usedGib, parts }) => ({
      usedGib: usedGib + modulesGib,
      parts: [{ app: KYMA_APP, gib: modulesGib, count: 1 }, ...parts],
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
): ClusterPlan {
  const ordered = largestFirst(instances);
  const largest = Math.max(0, ...ordered.map(({ gib }) => gib));

  const candidates = sizes.flatMap((vmSize) => {
    const allocatable = allocatableGib(vmSize.memoryGib, modules);
    for (let nodes = MIN_NODES; nodes <= MAX_NODES; nodes++) {
      const room = allocatable - clusterBandGib(modules) / nodes;
      if (room + EPSILON < largest) continue;
      if (fitsOn(ordered, Array(nodes).fill(room))) return [{ vmSize, nodes }];
    }
    return [];
  });

  // More than any cluster can hold: the largest one there is, as full as it
  // gets.
  if (candidates.length === 0) {
    return plan(sizes[sizes.length - 1], MAX_NODES, ordered, modules);
  }

  const best = candidates.reduce(cheaper);
  return plan(best.vmSize, best.nodes, ordered, modules);
}

// The same instances with more of them at busy times: how many machines of
// the same size that takes. It is the demand that grows, not the machine
// count, so a cluster with room to spare does not grow at all. The Kyma
// modules and cluster services stay on the base machines, as they are; machines the autoscaler adds
// run applications only.
export function peakMachines(
  instances: Instance[],
  base: ClusterPlan,
  peakFactor: number,
  modules: KymaModules = 'default',
): number {
  // Every instance of an application is the same size, so scale per
  // application.
  const apps = new Map<number, { gib: number; count: number }>();
  for (const { app, gib } of instances) {
    const entry = apps.get(app) ?? { gib, count: 0 };
    entry.count += 1;
    apps.set(app, entry);
  }
  const scaled = largestFirst(
    [...apps].flatMap(([app, { gib, count }]) =>
      Array.from({ length: Math.ceil(count * peakFactor) }, () => ({
        app,
        gib,
      })),
    ),
  );
  const allocatable = allocatableGib(base.vmSize.memoryGib, modules);
  const baseRoom = allocatable - clusterBandGib(modules) / base.nodes;
  let needed = MAX_PEAK_NODES;
  for (let total = base.nodes; total <= MAX_PEAK_NODES; total++) {
    const rooms = Array.from({ length: total }, (_, index) =>
      index < base.nodes ? baseRoom : allocatable,
    );
    if (fitsOn(scaled, rooms)) {
      needed = total;
      break;
    }
  }
  return Math.min(MAX_PEAK_NODES, Math.max(base.nodes, needed));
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
export function peakMachinesForTotal(
  memoryGib: number,
  base: ClusterPlan,
  peakFactor: number,
  modules: KymaModules = 'default',
): number {
  const needed = memoryGib * peakFactor + clusterBandGib(modules);
  return Math.min(
    MAX_PEAK_NODES,
    Math.max(base.nodes, Math.ceil(needed / base.allocatableGib)),
  );
}
