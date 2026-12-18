import { atom } from 'jotai';
import config from '../../config.json';
import { STORAGE_BLOCK_SIZE_GIB } from '../../calculatorFunctions/storageCosts/storageBlocks';
import {
  ConfigSnapshot,
  configSnapshotAtom,
  DEFAULT_SNAPSHOT,
} from '../../state/configSnapshot';
import { LOAD_PROFILES } from '../../state/nodes/loadProfiles';
import { decodeJson, encodeJson } from '../../utils/base64url';
import snapToStep from '../../utils/snapToStep';
import {
  ClusterPlan,
  Instance,
  KymaModules,
  MAX_CLUSTER_MEMORY_GIB,
  peakMachines,
  peakMachinesForTotal,
  planForInstances,
  planForTotal,
} from '../../calculatorFunctions/sizing/planCluster';

// What the guided mode asks. The answers say what someone runs; the
// configuration they produce says what Kyma runs for it. Only the
// configuration is shared with the other modes.
export const GUIDED_ORIGINS = ['cloud-foundry', 'new'] as const;
export type GuidedOrigin = (typeof GUIDED_ORIGINS)[number];

export interface GuidedApp {
  name: string;
  instances: number;
  // Memory of one instance, as Cloud Foundry states it.
  memoryMb: number;
}

export interface GuidedAnswers {
  // Where the estimate starts from; it changes how the questions are worded.
  origin: GuidedOrigin;
  // Sized from the list of applications, or from their total alone.
  sizing: 'apps' | 'total';
  apps: GuidedApp[];
  // Used when only the total is known.
  memoryGib: number;
  // Capacity needed at busy times, relative to normal. 1 is a fixed size.
  peakFactor: number;
  // Share of the time spent at the peak, in percent: one of the load profiles.
  loadPercent: number;
  // Data the applications keep on volumes, without the cluster's own.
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

// Memory sizes an instance is usually given.
export const MEMORY_OPTIONS_MB = [
  128, 256, 512, 1024, 2048, 4096, 8192, 16384, 32768, 65536,
];

export const PEAK_FACTORS = [1.5, 2, 3];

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
export const CLUSTER_DATA_GIB =
  config.Storage.FreeStorageBlocks * STORAGE_BLOCK_SIZE_GIB;

export const GUIDED_LIMITS = {
  apps: 30,
  nameLength: 40,
  instances: { min: 1, max: 100, step: 1 },
  memoryGib: { min: 1, max: MAX_CLUSTER_MEMORY_GIB, step: 1 },
  dataGib: { min: 0, max: config.Storage.Max - CLUSTER_DATA_GIB, step: 1 },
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
    { name: 'frontend', instances: 2, memoryMb: 512 },
    { name: 'backend', instances: 2, memoryMb: 2048 },
  ],
};

export const startingAnswers = (origin: GuidedOrigin): GuidedAnswers => ({
  origin,
  sizing: 'apps',
  apps: EXAMPLE_APPS[origin],
  memoryGib: 8,
  peakFactor: 1,
  loadPercent: DEFAULT_LOAD,
  dataGib: 0,
  modules: 'default',
  services: [],
  redisTier: NO_REDIS,
});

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

// Every instance the answers run, one entry each.
const guidedInstances = (answers: GuidedAnswers): Instance[] =>
  answers.apps.flatMap((app, index) =>
    Array.from({ length: app.instances }, () => ({
      app: index,
      gib: app.memoryMb / 1024,
    })),
  );

// The machines the answers need, and what runs on each.
export function guidedPlan(answers: GuidedAnswers): ClusterPlan {
  if (answers.sizing === 'total')
    return planForTotal(answers.memoryGib, answers.modules);
  return planForInstances(guidedInstances(answers), answers.modules);
}

// How far the cluster grows at busy times: the machines the same instances
// need when there are peakFactor times as many of them.
export function guidedPeakNodes(
  answers: GuidedAnswers,
  plan: ClusterPlan = guidedPlan(answers),
): number {
  if (answers.peakFactor <= 1) return plan.nodes;
  return answers.sizing === 'total'
    ? peakMachinesForTotal(
        answers.memoryGib,
        plan,
        answers.peakFactor,
        answers.modules,
      )
    : peakMachines(
        guidedInstances(answers),
        plan,
        answers.peakFactor,
        answers.modules,
      );
}

// True when busy times are expected but the machines already running have
// room for them, so the cluster keeps one size.
export function fitsWithoutScaling(
  answers: GuidedAnswers,
  plan: ClusterPlan = guidedPlan(answers),
): boolean {
  return answers.peakFactor > 1 && guidedPeakNodes(answers, plan) <= plan.nodes;
}

// The configuration the answers stand for: one pool that holds the
// applications and grows at busy times, their data on persistent volumes,
// everything else at its default.
export function guidedSnapshot(answers: GuidedAnswers): ConfigSnapshot {
  const plan = guidedPlan(answers);
  const { vmSize, nodes } = plan;
  const scales = answers.peakFactor > 1;
  return {
    ...DEFAULT_SNAPSHOT,
    pools: [
      {
        ...DEFAULT_SNAPSHOT.pools[0],
        vmSize: vmSize.value,
        nodes,
        maxNodes: guidedPeakNodes(answers, plan),
        loadPercent: scales
          ? answers.loadPercent
          : DEFAULT_SNAPSHOT.pools[0].loadPercent,
      },
    ],
    storage: {
      ...DEFAULT_SNAPSHOT.storage,
      standardGib: answers.dataGib > 0 ? answers.dataGib + CLUSTER_DATA_GIB : 0,
    },
    redisTier: answers.redisTier,
  };
}

function sanitizeApp(value: unknown): GuidedApp | null {
  if (!value || typeof value !== 'object') return null;
  const app = value as Record<string, unknown>;
  return {
    name: (typeof app.name === 'string' ? app.name : '').slice(
      0,
      GUIDED_LIMITS.nameLength,
    ),
    instances: snapToStep(Number(app.instances), GUIDED_LIMITS.instances) ?? 1,
    memoryMb:
      MEMORY_OPTIONS_MB.find((option) => option === app.memoryMb) ?? 1024,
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
    memoryGib:
      snapToStep(Number(value.memoryGib), GUIDED_LIMITS.memoryGib) ??
      start.memoryGib,
    // Peaks at no load are what an older link made of the "Steady" profile of
    // Advanced: they stay steady.
    peakFactor:
      value.loadPercent === 0
        ? 1
        : (PEAK_FACTORS.find((factor) => factor === value.peakFactor) ?? 1),
    loadPercent:
      LOAD_PROFILES.find(({ percent }) => percent === value.loadPercent)
        ?.percent ?? start.loadPercent,
    dataGib:
      snapToStep(Number(value.dataGib), GUIDED_LIMITS.dataGib) ?? start.dataGib,
    // Links from before the choice existed run the default modules.
    modules: value.modules === 'minimal' ? 'minimal' : 'default',
    services: BACKING_SERVICES.map(({ id }) => id).filter((id) =>
      services.includes(id),
    ),
    redisTier:
      config.RedisCosts.Tiers.find(({ key }) => key === value.redisTier)?.key ??
      start.redisTier,
  };
}

export const encodeAnswers = (answers: GuidedAnswers) => encodeJson(answers);

export const decodeAnswers = (encoded: string) =>
  sanitizeAnswers(decodeJson(encoded));

// Null until a starting point has been picked.
const answersAtom = atom<GuidedAnswers | null>(null);

// Pricing belongs to the estimate. The wizard only determines the cluster.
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

// The form, or the page that follows "See my estimate". Part of the link, so
// Back from another mode returns to the page that was left.
export const guidedViewAtom = atom<'form' | 'result'>('form');
guidedViewAtom.debugLabel = 'guidedViewAtom';
