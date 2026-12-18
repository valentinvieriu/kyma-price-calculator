import { atom } from 'jotai';
import config from '../../config.json';
import {
  CostLine,
  CostLineGroup,
  costLineGroupsAtom,
  NOTES,
  poolStep,
} from '../../state/breakdown/costLines';
import {
  BASE_STEP,
  CATEGORY_COLORS,
  categoryShade,
} from '../../state/breakdown/categoryColors';
import {
  NODE_VOLUME_BLOCK_HOURLY_RATE,
  nodeHourlyRate,
  STORAGE_BLOCK_HOURLY_RATE,
} from '../../calculatorFunctions/rates';
import { STORAGE_BLOCK_SIZE_GIB } from '../../calculatorFunctions/storageCosts/storageBlocks';
import { applyConversionRateState } from '../../state/additionalConfig/applyConversionRateState';
import { timeConsumptionState } from '../../state/additionalConfig/timeConsumptionState';
import { totalCostsAtom } from '../../state/costState';
import { dateFormat, formatNumber } from '../../utils/format';
import { redisInstanceLabel } from '../../state/additionalConfig/redisTiers';
import { parseIsoDate, periodDays, UsageStatementV1 } from './usageStatement';

// What Explain shows, whether it comes from an estimate or from a bill.
export interface Statement {
  source: 'estimate' | 'usage';
  // The runtime the statement is about, when known.
  title?: string;
  meta: { label: string; value: string }[];
  // Estimate: hours per month. Usage: hours in the period.
  hours?: number;
  // Billed period, usage only.
  period?: string;
  // EUR per CU.
  rate: number;
  totalCU: number;
  groups: CostLineGroup[];
  // Usage only: node-hours metered over the period.
  nodeHours?: number;
  // Usage only, when the billing service said what it charged.
  check?: { chargedCU: number; difference: number };
}

export const estimateStatementAtom = atom<Statement>((get) => ({
  source: 'estimate',
  meta: [],
  hours: get(timeConsumptionState),
  rate: get(applyConversionRateState),
  totalCU: get(totalCostsAtom).CU,
  groups: get(costLineGroupsAtom),
}));
estimateStatementAtom.debugLabel = 'estimateStatementAtom';

// "1 – 31 October 2026", "28 September – 3 October 2026", in the order and
// words of the reader's locale.
export function formatPeriod({ start, end }: UsageStatementV1['period']) {
  const from = new Date(parseIsoDate(start) ?? 0);
  const to = new Date(parseIsoDate(end) ?? 0);
  return dateFormat({
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).formatRange(from, to);
}

// A billed total within half a percent of ours is rounding, not a difference.
export const CHECK_TOLERANCE = 0.005;

export const checkDiffers = ({
  chargedCU,
  difference,
}: NonNullable<Statement['check']>) =>
  Math.abs(difference) > CHECK_TOLERANCE * chargedCU;

// Non-breaking spaces keep "≈ 1 node" on one line.
const average = (nodes: number) => {
  const value = formatNumber(nodes, 1);
  return `≈\u00a0${value}\u00a0${value === '1' ? 'node' : 'nodes'}`;
};

const vmSizeLabel = (vcpus: number, memoryGib: number) =>
  `${vcpus} vCPU · ${memoryGib} GiB RAM`;

const perHour = (rate: number) => `${formatNumber(rate, 6)} CU per hour`;

// A factor of 1 changes nothing, so the formula leaves it out.
const times = (factor: number) => (factor === 1 ? '' : ` × ${factor}`);

// Prices a bill with the calculator's own rates. Quantities are used exactly
// as metered.
export function usageToStatement(usage: UsageStatementV1): Statement {
  const days = periodDays(usage.period);
  const periodHours = days * 24;
  const rate = usage.rate ?? config.ConversionRate.Default;
  const { storage = {}, redis = [] } = usage;

  const nodeLines = usage.nodes
    .map(({ machineType, vmSize, hours, pool }): CostLine => {
      const type = config.nodeConfig.MachineTypes.find(
        ({ value }) => value === machineType,
      )!;
      const size = type.VMSizeOptions.find(({ value }) => value === vmSize)!;
      const hourly = nodeHourlyRate(size.computeUnits, type.multiple);
      return {
        text: pool ?? vmSizeLabel(size.vcpus, size.memoryGib),
        description: `${pool ? `${vmSizeLabel(size.vcpus, size.memoryGib)} · ` : ''}${machineType} · ${average(hours / periodHours)} on average`,
        formula: `${formatNumber(hours)} node-hours × ${perHour(hourly)}`,
        cu: hours * hourly,
        color: categoryShade('nodes', BASE_STEP),
      };
    })
    .filter(({ cu }) => cu > 0)
    .map((line, index, all) => ({
      ...line,
      color: categoryShade('nodes', poolStep(index, all.length)),
    }));

  const block = perHour(STORAGE_BLOCK_HOURLY_RATE);
  const storageLines: CostLine[] = [
    {
      text: 'Persistent Volumes',
      description: 'Billable blocks, free block deducted',
      formula: `${formatNumber(storage.standard ?? 0)} block-hours × ${block}`,
      cu: (storage.standard ?? 0) * STORAGE_BLOCK_HOURLY_RATE,
      color: categoryShade('storage', poolStep(0, 4)),
      note: NOTES.freeDeducted,
    },
    {
      text: 'Shared File Storage (NFS)',
      shortText: 'Shared Files (NFS)',
      description: `Blocks of ${STORAGE_BLOCK_SIZE_GIB} GiB`,
      formula: `${formatNumber(storage.nfs ?? 0)} block-hours${times(config.NFSStorage.multiplier)} × ${block}`,
      cu:
        (storage.nfs ?? 0) *
        config.NFSStorage.multiplier *
        STORAGE_BLOCK_HOURLY_RATE,
      color: categoryShade('storage', poolStep(1, 4)),
      note: NOTES.nfs,
    },
    {
      text: 'Volume Snapshots',
      description: `Blocks of ${STORAGE_BLOCK_SIZE_GIB} GiB`,
      formula: `${formatNumber(storage.snapshot ?? 0)} block-hours${times(config.SnapshotStorage.multiplier)} × ${block}`,
      cu:
        (storage.snapshot ?? 0) *
        config.SnapshotStorage.multiplier *
        STORAGE_BLOCK_HOURLY_RATE,
      color: categoryShade('storage', poolStep(2, 4)),
    },
    {
      text: 'Extra Node Disk',
      description: 'From worker node pools',
      formula: `${formatNumber(storage.nodeDisk ?? 0)} block-hours × ${perHour(NODE_VOLUME_BLOCK_HOURLY_RATE)}`,
      cu: (storage.nodeDisk ?? 0) * NODE_VOLUME_BLOCK_HOURLY_RATE,
      color: categoryShade('storage', poolStep(3, 4)),
    },
  ].filter(({ cu }) => cu > 0);

  const redisLines = redis
    .map(({ tier, hours }, index): CostLine => {
      const { storageGib } = config.RedisCosts.Tiers.find(
        ({ key }) => key === tier,
      )!;
      const blocks = storageGib / STORAGE_BLOCK_SIZE_GIB;
      return {
        // Numbered like the caches of an estimate once there are several.
        text: redisInstanceLabel(index, redis.length),
        description: `${tier} · ${storageGib} GiB`,
        formula: `${formatNumber(hours)} hours × ${formatNumber(blocks, 2)} blocks × ${block}`,
        cu: hours * blocks * STORAGE_BLOCK_HOURLY_RATE,
        color: categoryShade('services', BASE_STEP),
      };
    })
    .filter(({ cu }) => cu > 0);

  const groups: CostLineGroup[] = [
    {
      id: 'nodes-cost',
      header: 'Worker Node Pools',
      color: CATEGORY_COLORS.nodes,
      lines: nodeLines,
    },
    {
      id: 'storage-cost',
      header: 'Storage',
      color: CATEGORY_COLORS.storage,
      lines: storageLines,
    },
    {
      id: 'additional-cost',
      header: 'Additional Services',
      color: CATEGORY_COLORS.services,
      lines: redisLines,
    },
  ];
  const totalCU = groups
    .flatMap(({ lines }) => lines)
    .reduce((sum, { cu }) => sum + cu, 0);

  const { runtime } = usage;
  const meta = [
    { label: 'Subaccount', value: runtime?.subaccount },
    { label: 'Region', value: runtime?.region },
    { label: 'Runtime ID', value: runtime?.id },
  ].flatMap(({ label, value }) => (value ? [{ label, value }] : []));

  return {
    source: 'usage',
    title: runtime?.name,
    meta,
    hours: periodHours,
    period: formatPeriod(usage.period),
    rate,
    totalCU,
    groups,
    nodeHours: usage.nodes.reduce((sum, { hours }) => sum + hours, 0),
    check:
      usage.chargedCU === undefined
        ? undefined
        : { chargedCU: usage.chargedCU, difference: totalCU - usage.chargedCU },
  };
}
