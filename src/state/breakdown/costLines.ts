import { atom } from 'jotai';
import {
  additionalCostsAtom,
  CostScenario,
  PoolCosts,
  poolCostsAtom,
  storageCostBreakdownAtom,
} from '../costState';
import { vmSizeLabel } from '../nodes/machineSetupState';
import { effectiveScenarioAtom } from '../scenarioState';
import { redisState } from '../additionalConfig/redisState';
import { GiBQuantityState } from '../storage/GiBQuantityState';
import { nfsGiBQuantityState } from '../storage/nfsGiBQuantityState';
import { snapshotGiBQuantityState } from '../storage/snapshotGiBQuantityState';
import {
  BASE_STEP,
  CATEGORY_COLORS,
  CategoryKey,
  categoryShade,
  LIGHTEST_STEP,
} from './categoryColors';
import { formatNumber, plural } from '../../utils/format';
import config from '../../config.json';
import { timeConsumptionState } from '../additionalConfig/timeConsumptionState';
import {
  NODE_VOLUME_BLOCK_HOURLY_RATE,
  nodeHourlyRate,
  STORAGE_BLOCK_HOURLY_RATE,
} from '../../calculatorFunctions/rates';
import {
  STORAGE_BLOCK_SIZE_GIB,
  toBillableBlocks,
} from '../../calculatorFunctions/storageCosts/storageBlocks';
import { CostCategory } from './costCategories';

const FREE_BLOCKS = config.Storage.FreeStorageBlocks;

// Said under the charge whose formula has the factor.
export const NOTES = {
  nfs: `Shared file storage is billed at ${config.NFSStorage.multiplier}× the block price.`,
  free:
    FREE_BLOCKS === 1
      ? `The first ${STORAGE_BLOCK_SIZE_GIB} GiB block is included with every cluster.`
      : `The first ${FREE_BLOCKS} blocks of ${STORAGE_BLOCK_SIZE_GIB} GiB are included with every cluster.`,
  // A bill's blocks come from the meter, which has done this already.
  freeDeducted: 'Blocks included with every cluster are already deducted.',
};

export interface CostLine {
  text: string;
  // For narrow layouts where the full text does not fit.
  shortText?: string;
  description: string;
  // The arithmetic behind the charge, in words.
  formula: string;
  cu: number;
  // Explains a factor in the formula, e.g. why NFS counts three times.
  note?: string;
  // A shade of the category colour from the chart palette, see categoryShade.
  color: string;
  // The band from the node to its category: the same hue, lighter, so bands
  // and nodes tell apart without any transparency.
  linkColor?: string;
  // Cost of nodes the autoscaler adds on top of a pool's minimum.
  scaleOut?: boolean;
}

export interface CostLineGroup {
  id: CostCategory['id'];
  header: string;
  color: string;
  linkColor?: string;
  lines: CostLine[];
}

// Items of one category share its hue and differ in lightness, darkest first,
// by taking steps of the palette's sequence for that hue. A single item keeps
// the plain colour; several spread over the middle of the ladder, leaving the
// light end to scale-out.
const FIRST_STEP = 1;
const LAST_STEP = 4;

export function poolStep(index: number, count: number) {
  return count < 2
    ? BASE_STEP
    : FIRST_STEP + Math.round((index * (LAST_STEP - FIRST_STEP)) / (count - 1));
}

// Extra node disk is billed as storage, so it takes the storage hue wherever
// it is drawn, also in the Cluster Total disk bar.
export const EXTRA_DISK_COLOR = categoryShade('storage', poolStep(3, 4));

// Scale-out is drawn lighter than the minimum it adds to.
const SCALE_OUT_STEPS = 2;
const scaleOutStep = (step: number) =>
  Math.min(step + SCALE_OUT_STEPS, LIGHTEST_STEP);

// Bands run two rungs lighter than the node they leave.
const LINK_STEPS = 2;
const linkShade = (category: CategoryKey, step: number) =>
  categoryShade(category, step + LINK_STEPS);

// "0,48 CU per hour × 720 hours"
const perHour = (rate: number, hours: number) =>
  `${formatNumber(rate)} CU per hour × ${formatNumber(hours)} hours`;

const blocks = (gib: number) => plural(toBillableBlocks(gib), 'block');

// The same names as in the configurator and the export.
export const poolName = (index: number) =>
  index === 0 ? 'Base Pool' : `Additional Pool ${index}`;

// Each pool as its minimum and the nodes the autoscaler adds in the active
// scenario, so the breakdown shows what load adds to the bill.
function poolLines(
  pools: PoolCosts[],
  hours: number,
  scenario: CostScenario,
): CostLine[] {
  return pools.flatMap(({ machine, scenarios }, index) => {
    const step = poolStep(index, pools.length);
    const { min } = scenarios;
    const active = scenarios[scenario];
    const extraNodes = active.nodes - min.nodes;
    const rate = perHour(
      nodeHourlyRate(machine.VMSize.computeUnits, machine.machineType.multiple),
      hours,
    );
    const lines: CostLine[] = [
      {
        text: poolName(index),
        // The base pool is always General Purpose; the machine type is only
        // worth saying where it can differ.
        description: `${min.nodes} × ${index > 0 ? `${machine.machineType.value} · ` : ''}${vmSizeLabel(machine)}`,
        formula: `${plural(min.nodes, 'node')} × ${rate}`,
        cu: min.compute,
        color: categoryShade('nodes', step),
        linkColor: linkShade('nodes', step),
      },
    ];
    if (extraNodes > 0) {
      const decimals = Number.isInteger(extraNodes) ? 0 : 2;
      const formattedExtra = formatNumber(extraNodes, decimals);
      const when = scenario === 'max' ? 'at maximum' : 'on average';
      lines.push({
        text: `${poolName(index)} Scale-Out`,
        shortText:
          index === 0 ? 'Base Pool Scale-Out' : `Pool ${index} Scale-Out`,
        description: `+${formattedExtra} nodes ${when}`,
        formula: `${formattedExtra} nodes ${when} × ${rate}`,
        cu: active.compute - min.compute,
        color: categoryShade('nodes', scaleOutStep(step)),
        linkColor: linkShade('nodes', scaleOutStep(step)),
        scaleOut: true,
      });
    }
    return lines;
  });
}

// Every billed item, grouped like the configuration sections, for the active
// autoscaling scenario.
export const costLineGroupsAtom = atom<CostLineGroup[]>((get) => {
  const scenario = get(effectiveScenarioAtom);
  const storage = get(storageCostBreakdownAtom);
  const redis = get(redisState);
  const redisCosts = get(additionalCostsAtom);
  const pools = get(poolCostsAtom);
  const hours = get(timeConsumptionState);
  const standardGib = get(GiBQuantityState);
  const nfsGib = get(nfsGiBQuantityState);
  const snapshotGib = get(snapshotGiBQuantityState);
  const blockRate = perHour(STORAGE_BLOCK_HOURLY_RATE, hours);
  const diskRate = perHour(NODE_VOLUME_BLOCK_HOURLY_RATE, hours);
  const nodeVolume = (at: CostScenario) =>
    pools.reduce((sum, { scenarios }) => sum + scenarios[at].volume, 0);
  // Blocks of extra disk across all nodes, e.g. 3 nodes × 2 blocks.
  const diskBlocks = (at: CostScenario) =>
    pools.reduce(
      (sum, { machine, scenarios }) =>
        sum +
        scenarios[at].nodes * toBillableBlocks(machine.additionalVolumeGib),
      0,
    );
  // Fixed per storage kind, so a kind keeps its shade when others are empty.
  const storageStep = (index: number) => poolStep(index, 4);
  const storageShade = (step: number) => categoryShade('storage', step);
  const storageLink = (step: number) => linkShade('storage', step);

  return [
    {
      id: 'nodes-cost',
      header: 'Worker Node Pools',
      color: CATEGORY_COLORS.nodes,
      linkColor: linkShade('nodes', BASE_STEP),
      lines: poolLines(pools, hours, scenario),
    },
    {
      id: 'storage-cost',
      header: 'Storage',
      color: CATEGORY_COLORS.storage,
      linkColor: linkShade('storage', BASE_STEP),
      lines: [
        {
          text: 'Persistent Volumes',
          description: `${formatNumber(standardGib)} GiB`,
          formula: `(${blocks(standardGib)} of ${STORAGE_BLOCK_SIZE_GIB} GiB − ${FREE_BLOCKS} free) × ${blockRate}`,
          cu: storage.standard,
          note: NOTES.free,
          color: storageShade(storageStep(0)),
          linkColor: storageLink(storageStep(0)),
        },
        {
          text: 'Shared File Storage (NFS)',
          shortText: 'Shared Files (NFS)',
          description: `${formatNumber(nfsGib)} GiB`,
          formula: `${blocks(nfsGib)} of ${STORAGE_BLOCK_SIZE_GIB} GiB${config.NFSStorage.multiplier === 1 ? '' : ` × ${config.NFSStorage.multiplier}`} × ${blockRate}`,
          cu: storage.nfs,
          note: NOTES.nfs,
          color: storageShade(storageStep(1)),
          linkColor: storageLink(storageStep(1)),
        },
        {
          text: 'Volume Snapshots',
          description: `${formatNumber(snapshotGib)} GiB`,
          formula: `${blocks(snapshotGib)} of ${STORAGE_BLOCK_SIZE_GIB} GiB × ${blockRate}`,
          cu: storage.snapshot,
          color: storageShade(storageStep(2)),
          linkColor: storageLink(storageStep(2)),
        },
        {
          text: 'Extra Node Disk',
          description: 'From worker node pools',
          formula: `${plural(diskBlocks('min'), 'block')} of ${STORAGE_BLOCK_SIZE_GIB} GiB × ${diskRate}`,
          cu: nodeVolume('min'),
          color: EXTRA_DISK_COLOR,
          linkColor: storageLink(storageStep(3)),
        },
        {
          text: 'Extra Node Disk Scale-Out',
          shortText: 'Extra Disk Scale-Out',
          description: 'Disks of the added nodes',
          formula: `${formatNumber(diskBlocks(scenario) - diskBlocks('min'), 2)} blocks ${scenario === 'max' ? 'at maximum' : 'on average'} × ${diskRate}`,
          cu: nodeVolume(scenario) - nodeVolume('min'),
          color: storageShade(scaleOutStep(storageStep(3))),
          linkColor: storageLink(scaleOutStep(storageStep(3))),
          scaleOut: true,
        },
      ].filter(({ cu }) => cu > 1e-9),
    },
    {
      id: 'additional-cost',
      header: 'Additional Services',
      color: CATEGORY_COLORS.services,
      linkColor: linkShade('services', BASE_STEP),
      lines:
        redisCosts > 0
          ? [
              {
                text: 'Redis',
                description: `${redis.tier} · ${redis.storageGib} GiB`,
                formula: `${redis.storageGib} GiB ÷ ${STORAGE_BLOCK_SIZE_GIB} = ${formatNumber(redis.storageGib / STORAGE_BLOCK_SIZE_GIB, 2)} blocks × ${blockRate}`,
                cu: redisCosts,
                color: categoryShade('services', BASE_STEP),
                linkColor: linkShade('services', BASE_STEP),
              },
            ]
          : [],
    },
  ];
});
costLineGroupsAtom.debugLabel = 'costLineGroupsAtom';

// One pool's charges in the summary's groups and colours, so its dialog draws
// the same cost flow as the total's: compute (minimum and scale-out) and the
// pool's extra disk, which is billed as storage.
export function poolCostLineGroups(
  pool: PoolCosts,
  hours: number,
  scenario: CostScenario,
): CostLineGroup[] {
  const { machine, scenarios } = pool;
  const extraNodes = scenarios[scenario].nodes - scenarios.min.nodes;
  const when = scenario === 'max' ? 'at maximum' : 'on average';
  const step = BASE_STEP;
  const nodeRate = perHour(
    nodeHourlyRate(machine.VMSize.computeUnits, machine.machineType.multiple),
    hours,
  );
  const diskBlocks = toBillableBlocks(machine.additionalVolumeGib);
  const diskRate = perHour(NODE_VOLUME_BLOCK_HOURLY_RATE, hours);
  const extra = formatNumber(extraNodes, Number.isInteger(extraNodes) ? 0 : 2);
  const storageStep = BASE_STEP;
  const lines = (group: CostLine[]) => group.filter(({ cu }) => cu > 1e-9);
  return [
    {
      id: 'nodes-cost',
      header: 'Compute',
      color: CATEGORY_COLORS.nodes,
      linkColor: linkShade('nodes', BASE_STEP),
      lines: lines([
        {
          text: 'Minimum Nodes',
          description: `${scenarios.min.nodes} × ${vmSizeLabel(machine)}`,
          formula: `${plural(scenarios.min.nodes, 'node')} × ${nodeRate}`,
          cu: scenarios.min.compute,
          color: categoryShade('nodes', step),
          linkColor: linkShade('nodes', step),
        },
        {
          text: 'Scale-Out',
          description: `+${extra} nodes ${when}`,
          formula: `${extra} nodes ${when} × ${nodeRate}`,
          cu: scenarios[scenario].compute - scenarios.min.compute,
          color: categoryShade('nodes', scaleOutStep(step)),
          linkColor: linkShade('nodes', scaleOutStep(step)),
          scaleOut: true,
        },
      ]),
    },
    {
      id: 'storage-cost',
      header: 'Extra Disk',
      color: CATEGORY_COLORS.storage,
      linkColor: linkShade('storage', BASE_STEP),
      lines: lines([
        {
          text: 'Extra Disk',
          description: `${plural(diskBlocks, 'block')} per node`,
          formula: `${plural(scenarios.min.nodes * diskBlocks, 'block')} × ${diskRate}`,
          cu: scenarios.min.volume,
          color: categoryShade('storage', storageStep),
          linkColor: linkShade('storage', storageStep),
        },
        {
          text: 'Disk Scale-Out',
          description: 'Disks of the added nodes',
          formula: `${formatNumber(extraNodes * diskBlocks, 2)} blocks ${when} × ${diskRate}`,
          cu: scenarios[scenario].volume - scenarios.min.volume,
          color: categoryShade('storage', scaleOutStep(storageStep)),
          linkColor: linkShade('storage', scaleOutStep(storageStep)),
          scaleOut: true,
        },
      ]),
    },
  ].filter((group) => group.lines.length > 0) as CostLineGroup[];
}

export const costLineCountAtom = atom((get) =>
  get(costLineGroupsAtom).reduce((count, { lines }) => count + lines.length, 0),
);
costLineCountAtom.debugLabel = 'costLineCountAtom';
