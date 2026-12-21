import { atom } from 'jotai';
import config from '../../config.json';
import {
  REQUESTED_SIZE_STEP_GIB,
  STORAGE_BLOCK_SIZE_GIB,
} from '../../calculatorFunctions/storageCosts/storageBlocks';
import {
  ConfigSnapshot,
  configSnapshotAtom,
  DEFAULT_SNAPSHOT,
} from '../../state/configSnapshot';
import { LOAD_PROFILES } from '../../state/nodes/loadProfiles';
import { decodeJson, encodeJson } from '../../utils/base64url';
import snapToStep from '../../utils/snapToStep';
import {
  appInstances,
  copiesAtPeak,
  Instance,
  KymaModules,
  MAX_CLUSTER_MEMORY_GIB,
  peakCapacity,
  peakCapacityForTotal,
  planForInstances,
  planForTotal,
  plannedCopies,
} from '../../calculatorFunctions/sizing/planCluster';

// What the guided mode asks. The answers say what someone runs; the
// configuration they produce says what Kyma runs for it. Only the
// configuration is shared with the other modes.
const GUIDED_VERSION = 2;
const GUIDED_ORIGINS = ['cloud-foundry', 'new'] as const;
type GuidedOrigin = (typeof GUIDED_ORIGINS)[number];
export type Priority = 'cost' | 'resilience';

export interface GuidedApp {
  name: string;
  // Imported baseline. New apps start with one and Guided determines scaling.
  instances: number;
  // Older links sized by memory alone.
  vcpus?: number;
  memoryMb: number;
  // One persistent volume for the application, independent of replica count.
  volumeGib?: number;
}

export interface GuidedAnswers {
  // Older links distinguished two sets of example applications.
  origin: GuidedOrigin;
  // Sized from the list of applications, or from their total alone.
  sizing: 'apps' | 'total';
  apps: GuidedApp[];
  // Absent on older estimates. The imported baselines survive a change of priority.
  priority?: Priority;
  // Used when only the total is known.
  memoryGib: number;
  // Capacity needed at busy times, relative to normal. 1 is a fixed size.
  peakFactor: number;
  // Share of the time spent at the peak, in percent: one of the load profiles.
  loadPercent: number;
  // Older links can carry a volume without an application assignment.
  dataGib: number;
  // The Kyma modules the cluster runs: Istio, API Gateway and the SAP BTP
  // Operator by default, or the operator alone.
  modules: KymaModules;
  // Backing services in use. They are billed on their own, so they only
  // appear in the recap.
  services: string[];
  // The Redis cache provisioned through Kyma, the one service on this bill.
  redisTier: string;
}

export const CPU_OPTIONS = [0.125, 0.25, 0.5, 1, 2, 4, 8, 16, 32];
export const DEFAULT_APP_CPU = 0.5;

// Memory sizes an instance is usually given.
export const MEMORY_OPTIONS_MB = [
  128, 256, 512, 1024, 2048, 4096, 8192, 16384, 32768, 65536,
];

export const PEAK_OPTIONS = [
  { factor: 1.5, label: '50% More', summary: '50% more demand' },
  { factor: 2, label: 'Double', summary: 'double the demand' },
  { factor: 3, label: 'Triple', summary: 'triple the demand' },
];

// Backing services of SAP BTP that applications commonly bind to. Kyma's own
// Redis cache is a separate question, as it is on this bill.
export const BACKING_SERVICES = [
  { id: 'postgresql', label: 'PostgreSQL' },
  { id: 'hana', label: 'SAP HANA Cloud' },
  { id: 'object-store', label: 'Object Store' },
  { id: 'messaging', label: 'Event Mesh or messaging' },
  { id: 'other', label: 'Other services' },
];

// "A", "A and B", "A, B and other services": the names of bound services in
// a sentence. "Other services" is lower-cased when it is not first.
export function listServices(ids: string[]): string {
  const names = BACKING_SERVICES.filter(({ id }) => ids.includes(id)).map(
    ({ id, label }, index) =>
      id === 'other' && index > 0 ? label.toLowerCase() : label,
  );
  if (names.length < 2) return names.join('');
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

// What the estimate says about services that are not in its price: the bound
// ones by name when they are known (from an import or an old link), otherwise
// the usual ones.
export function backingServicesNote(services: string[]): string {
  const names = listServices(services);
  if (names === '') {
    return 'SAP BTP services your applications bind to, such as PostgreSQL, SAP HANA Cloud, Object Store or Event Mesh, are billed separately.';
  }
  return `Your applications bind to ${names}. SAP BTP bills these services separately.`;
}

// The cluster keeps its operational data in the first, free block.
const CLUSTER_DATA_GIB =
  config.Storage.FreeStorageBlocks * STORAGE_BLOCK_SIZE_GIB;

export const GUIDED_LIMITS = {
  apps: 30,
  nameLength: 40,
  instances: { min: 1, max: 100, step: 1 },
  memoryGib: { min: 1, max: MAX_CLUSTER_MEMORY_GIB, step: 1 },
  dataGib: { min: 0, max: config.Storage.Max - CLUSTER_DATA_GIB, step: 1 },
  volumeGib: {
    min: config.Storage.Min,
    max: config.Storage.Max,
    step: REQUESTED_SIZE_STEP_GIB,
  },
  volumes: config.Storage.MaxItems,
};

const NO_REDIS = config.RedisCosts.Tiers[0].key;
const DEFAULT_LOAD = LOAD_PROFILES[0].percent;

// A small system to start from, so the first thing on screen is a cluster
// with something running in it. Marked as an example until it is edited.
export const EXAMPLE_APPS: Record<GuidedOrigin, GuidedApp[]> = {
  'cloud-foundry': [
    { name: 'web', instances: 2, memoryMb: 1024 },
    { name: 'api', instances: 3, memoryMb: 2048 },
    { name: 'worker', instances: 1, memoryMb: 4096 },
  ],
  new: [
    { name: 'frontend', instances: 1, vcpus: 0.25, memoryMb: 512 },
    { name: 'backend', instances: 1, vcpus: DEFAULT_APP_CPU, memoryMb: 2048 },
  ],
};

export const startingAnswers = (
  origin: GuidedOrigin = 'new',
): GuidedAnswers => ({
  origin,
  sizing: 'apps',
  apps: EXAMPLE_APPS[origin],
  ...(origin === 'new' && { priority: 'cost' }),
  memoryGib: 8,
  peakFactor: 1,
  loadPercent: DEFAULT_LOAD,
  dataGib: 0,
  modules: origin === 'new' ? 'minimal' : 'default',
  services: [],
  redisTier: NO_REDIS,
});

export function withPriority(
  answers: GuidedAnswers,
  priority: Priority,
): GuidedAnswers {
  if (priority === answers.priority) return answers;
  return {
    ...answers,
    priority,
    modules: priority === 'cost' ? 'minimal' : 'default',
  };
}

export function applicationDemand(app: GuidedApp, answers: GuidedAnswers) {
  const normal = plannedCopies(
    app.instances,
    answers.priority === 'resilience',
  );
  return { normal, peak: copiesAtPeak(normal, answers.peakFactor) };
}

export function workloadDemand(answers: GuidedAnswers) {
  return answers.apps.reduce(
    (total, app) => {
      const { normal, peak } = applicationDemand(app, answers);
      return {
        normal: total.normal + normal,
        peak: total.peak + peak,
        vcpus: total.vcpus + normal * (app.vcpus ?? 0),
        memoryGib: total.memoryGib + (normal * app.memoryMb) / 1024,
      };
    },
    { normal: 0, peak: 0, vcpus: 0, memoryGib: 0 },
  );
}

export const isExample = (answers: GuidedAnswers) =>
  answers.sizing === 'apps' &&
  JSON.stringify(answers.apps) === JSON.stringify(EXAMPLE_APPS[answers.origin]);

// Nothing answered yet: every answer is still the starting one. The cost and
// cluster are only called an example while this holds; the app list alone
// can stay the example while peaks or data have been answered.
export const isUntouched = (answers: GuidedAnswers) =>
  JSON.stringify(answers) === JSON.stringify(startingAnswers(answers.origin));

export const appMemoryGib = ({ instances, memoryMb }: GuidedApp) =>
  (instances * memoryMb) / 1024;

export const totalMemoryGib = (answers: GuidedAnswers) =>
  answers.sizing === 'total'
    ? answers.memoryGib
    : answers.apps.reduce((sum, app) => sum + appMemoryGib(app), 0);

// Keep the original volume first in Advanced. Each claim rounds separately.
export function guidedVolumes({ dataGib, apps }: GuidedAnswers): number[] {
  return [dataGib, ...apps.map((app) => app.volumeGib ?? 0)].filter(
    (gib) => gib > 0,
  );
}

// Every instance the answers run, one entry each.
const guidedInstances = (answers: GuidedAnswers): Instance[] =>
  answers.apps.flatMap((app, index) =>
    appInstances(
      index,
      app.memoryMb / 1024,
      app.instances,
      answers.priority === 'resilience',
      app.vcpus,
    ),
  );

// Price and illustrate the same pool, including any limit reached at peak.
export function guidedPlan(answers: GuidedAnswers) {
  const { sizing, memoryGib, modules, peakFactor } = answers;
  const instances = sizing === 'total' ? [] : guidedInstances(answers);
  const base =
    sizing === 'total'
      ? planForTotal(memoryGib, modules)
      : planForInstances(
          instances,
          modules,
          answers.priority === 'resilience' ? 'workload' : 'base',
        );
  const peak =
    peakFactor <= 1
      ? { nodes: base.nodes, fits: base.fits }
      : sizing === 'total'
        ? peakCapacityForTotal(memoryGib, base, peakFactor, modules)
        : peakCapacity(instances, base, peakFactor, modules);
  return { ...base, peak };
}

export const guidedPeakNodes = (
  answers: GuidedAnswers,
  plan = guidedPlan(answers),
) => plan.peak.nodes;

// True when busy times are expected but the machines already running have
// room for them, so the cluster keeps one size.
export function fitsWithoutScaling(
  answers: GuidedAnswers,
  plan = guidedPlan(answers),
): boolean {
  return (
    answers.peakFactor > 1 && plan.peak.fits && plan.peak.nodes <= plan.nodes
  );
}

// Keep Kyma on the minimum fixed base pool when applications have their
// own three-zone pool. Only the pool carrying the apps scales with demand.
const base = DEFAULT_SNAPSHOT.pools[0];
export const KYMA_BASE = { ...base, autoscaling: false, maxNodes: base.nodes };

export function guidedSnapshot(
  answers: GuidedAnswers,
  plan = guidedPlan(answers),
): ConfigSnapshot {
  const dedicated =
    answers.priority === 'resilience' && answers.sizing === 'apps';
  const maxNodes = plan.peak.nodes;
  const apps = {
    machineType: base.machineType,
    vmSize: plan.vmSize.value,
    ...(dedicated && { haZones: true }),
    autoscaling: dedicated ? maxNodes > plan.nodes : base.autoscaling,
    nodes: plan.nodes,
    maxNodes,
    extraVolumeGib: base.extraVolumeGib,
    loadPercent:
      answers.peakFactor > 1 ? answers.loadPercent : base.loadPercent,
  };
  return {
    ...DEFAULT_SNAPSHOT,
    pools: dedicated ? [KYMA_BASE, apps] : [apps],
    storage: {
      ...DEFAULT_SNAPSHOT.storage,
      volumes: guidedVolumes(answers),
    },
    redis: answers.redisTier === NO_REDIS ? [] : [answers.redisTier],
  };
}

// Only scalar values from older links may be coerced to numbers.
const numeric = (value: unknown) =>
  typeof value === 'string' || typeof value === 'number' ? Number(value) : NaN;

function sanitizeApp(value: unknown): GuidedApp | null {
  if (!value || typeof value !== 'object') return null;
  const app = value as Record<string, unknown>;
  return {
    name: (typeof app.name === 'string' ? app.name : '').slice(
      0,
      GUIDED_LIMITS.nameLength,
    ),
    instances: snapToStep(numeric(app.instances), GUIDED_LIMITS.instances) ?? 1,
    ...(typeof app.vcpus === 'number' &&
      CPU_OPTIONS.includes(app.vcpus) && { vcpus: app.vcpus }),
    memoryMb:
      MEMORY_OPTIONS_MB.find((option) => option === app.memoryMb) ?? 1024,
    ...(typeof app.volumeGib === 'number' &&
      app.volumeGib > 0 && { volumeGib: app.volumeGib }),
  };
}

// Answers can come from a hand-edited link: keep every value in range.
export function sanitizeAnswers(
  value: Record<string, unknown> | null,
): GuidedAnswers | null {
  if (!value) return null;
  const start = startingAnswers(
    GUIDED_ORIGINS.find((origin) => origin === value.origin) ?? 'new',
  );
  const apps = Array.isArray(value.apps)
    ? value.apps
        .map(sanitizeApp)
        .filter((app) => app !== null)
        .slice(0, GUIDED_LIMITS.apps)
    : // A link that names no applications has none: the example ones are for
      // the first visit in the app, and would show someone else's cluster.
      [];
  const services = Array.isArray(value.services) ? value.services : [];

  return {
    origin: start.origin,
    sizing: value.sizing === 'total' ? 'total' : 'apps',
    apps,
    ...(value.v === GUIDED_VERSION &&
      (value.priority === 'cost' || value.priority === 'resilience') && {
        priority: value.priority,
      }),
    memoryGib:
      snapToStep(numeric(value.memoryGib), GUIDED_LIMITS.memoryGib) ??
      start.memoryGib,
    // Peaks at no load are what an older link made of the "Steady" profile of
    // Advanced: they stay steady.
    peakFactor:
      value.loadPercent === 0
        ? 1
        : (PEAK_OPTIONS.find(({ factor }) => factor === value.peakFactor)
            ?.factor ?? 1),
    loadPercent:
      LOAD_PROFILES.find(({ percent }) => percent === value.loadPercent)
        ?.percent ?? start.loadPercent,
    dataGib:
      snapToStep(numeric(value.dataGib), GUIDED_LIMITS.dataGib) ??
      start.dataGib,
    // Links from before the choice existed run the default modules.
    modules:
      value.modules === 'minimal' ||
      (value.modules === undefined && value.priority === 'cost')
        ? 'minimal'
        : 'default',
    services: BACKING_SERVICES.map(({ id }) => id).filter((id) =>
      services.includes(id),
    ),
    redisTier:
      config.RedisCosts.Tiers.find(({ key }) => key === value.redisTier)?.key ??
      start.redisTier,
  };
}

export const encodeAnswers = (answers: GuidedAnswers) =>
  encodeJson({ v: GUIDED_VERSION, ...answers });

// Version 2 uses the same defaults as older links, but never silently
// substitutes a different size, application, module set or load.
function guidedLinkError(
  value: Record<string, unknown>,
  answers: GuidedAnswers,
) {
  const apps = value.apps === undefined ? [] : value.apps;
  if (value.v !== GUIDED_VERSION) {
    if (
      value.priority !== undefined ||
      (Array.isArray(apps) &&
        apps.some(
          (app) => app?.volumeGib !== undefined || app?.vcpus !== undefined,
        ))
    )
      return 'Use version 2 for sizing priorities, CPU or storage per application.';
    return null;
  }

  for (const field of [
    'origin',
    'sizing',
    'modules',
    'redisTier',
    'memoryGib',
    'dataGib',
    'loadPercent',
    'peakFactor',
  ] as const) {
    if (value[field] !== undefined && value[field] !== answers[field]) {
      return `The Guided link has an invalid ${field} value.`;
    }
  }
  if (answers.peakFactor > 1 && !answers.loadPercent)
    return 'Choose a busy time profile for the requested peak.';
  if (
    value.priority !== undefined &&
    (!answers.priority || answers.sizing !== 'apps')
  )
    return 'Choose cost or resilience for an application list.';
  if (
    value.services !== undefined &&
    (!Array.isArray(value.services) ||
      value.services.length !== answers.services.length ||
      value.services.some((id) => !answers.services.includes(id)))
  )
    return 'Choose each supported backing service at most once.';

  if (!Array.isArray(apps) || apps.length !== answers.apps.length)
    return `Provide a list of up to ${GUIDED_LIMITS.apps} applications.`;
  for (const [index, app] of apps.entries()) {
    const row = answers.apps[index];
    if (
      Array.isArray(app) ||
      (app.name !== undefined && app.name !== row.name) ||
      (app.instances !== undefined && app.instances !== row.instances) ||
      (app.vcpus !== undefined && app.vcpus !== row.vcpus) ||
      (app.memoryMb !== undefined && app.memoryMb !== row.memoryMb)
    )
      return `Check the name, instances, CPU and memory for application ${index + 1}.`;
    const { volumeGib } = app;
    if (volumeGib === undefined) continue;
    if (
      !Number.isInteger(volumeGib) ||
      volumeGib < GUIDED_LIMITS.volumeGib.min ||
      volumeGib > GUIDED_LIMITS.volumeGib.max
    )
      return `Storage for application ${index + 1} must be a whole number from 0 to ${GUIDED_LIMITS.volumeGib.max} GiB.`;
    if (volumeGib && answers.sizing !== 'apps')
      return 'Storage per application requires an application list.';
  }
  if (guidedVolumes(answers).length > GUIDED_LIMITS.volumes)
    return `An estimate can include up to ${GUIDED_LIMITS.volumes} persistent volumes.`;
  return null;
}

export function readGuidedLink(encoded: string) {
  const value = decodeJson(encoded);
  if (!value || Array.isArray(value))
    return {
      answers: null,
      error: 'The answers in the link could not be read.',
    };
  if (value.v !== undefined && value.v !== 1 && value.v !== GUIDED_VERSION)
    return {
      answers: null,
      error: 'This version of the Guided link is not supported.',
    };

  const answers = sanitizeAnswers(value)!;
  const error = guidedLinkError(value, answers);
  return { answers: error ? null : answers, error };
}

export const decodeAnswers = (encoded: string) =>
  readGuidedLink(encoded).answers;

// Null until a starting point has been picked.
const answersAtom = atom<GuidedAnswers | null>(null);

// Pricing belongs to the estimate. The form only determines the cluster.
function withPricing(cluster: ConfigSnapshot, pricing: ConfigSnapshot) {
  const { hoursPerMonth, conversionRate } = pricing;
  return { ...cluster, hoursPerMonth, conversionRate };
}

export function sameCluster(a: ConfigSnapshot, b: ConfigSnapshot) {
  return JSON.stringify(withPricing(a, b)) === JSON.stringify(b);
}

export const guidedAnswersAtom = atom(
  (get) => get(answersAtom),
  (get, set, answers: GuidedAnswers | null) => {
    set(answersAtom, answers);
    set(
      configSnapshotAtom,
      answers
        ? withPricing(guidedSnapshot(answers), get(configSnapshotAtom))
        : DEFAULT_SNAPSHOT,
    );
  },
);
guidedAnswersAtom.debugLabel = 'guidedAnswersAtom';

// Restores answers from a link without touching the configuration, which the
// link carries as well.
export const restoreGuidedAnswersAtom = atom(
  null,
  (_get, set, answers: GuidedAnswers | null) => set(answersAtom, answers),
);

// False once the configuration was changed elsewhere, e.g. fine-tuned in the
// advanced mode, so the answers no longer describe it.
export const guidedInSyncAtom = atom((get) => {
  const answers = get(answersAtom);
  return (
    answers !== null &&
    sameCluster(guidedSnapshot(answers), get(configSnapshotAtom))
  );
});
guidedInSyncAtom.debugLabel = 'guidedInSyncAtom';

// The plan behind the current answers, for the picture of the cluster.
export const guidedPlanAtom = atom((get) => {
  const answers = get(answersAtom);
  return answers ? guidedPlan(answers) : null;
});
guidedPlanAtom.debugLabel = 'guidedPlanAtom';
