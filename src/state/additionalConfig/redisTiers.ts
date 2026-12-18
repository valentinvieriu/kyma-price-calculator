import { atom } from 'jotai';
import config from '../../config.json';
import calculateAdditionalCosts from '../../calculatorFunctions/additionalConfig/calculateAdditionalCosts';
import { STORAGE_BLOCK_SIZE_GIB } from '../../calculatorFunctions/storageCosts/storageBlocks';
import { BLOCK_RATE_LABEL } from '../../calculatorFunctions/storageCosts/storageRowView';
import type { FormulaLine } from '../../components/common/Formula';
import { type CostPrecision, formatCU, formatNumber } from '../../utils/format';
import { costPrecisionAtom } from '../displaySettings';
import { type RedisSize } from './redisState';
import { timeConsumptionState } from './timeConsumptionState';

export const REDIS_TIERS: readonly RedisSize[] = config.RedisCosts.Tiers.map(
  ({ key, storageGib }) => ({ tier: key, storageGib }),
);

export interface RedisTierOption {
  key: string;
  // Size and price for the selected period, e.g. "182 GiB · 82 CU".
  additionalText?: string;
}

export function redisTierOptions(
  hours: number,
  precision?: CostPrecision,
): RedisTierOption[] {
  return REDIS_TIERS.map(({ tier, storageGib }) => ({
    key: tier,
    additionalText: storageGib
      ? `${storageGib} GiB · ${formatCU(calculateAdditionalCosts({ redisStorageGib: storageGib, timeConsumption: hours }), precision)}`
      : undefined,
  }));
}

// The size to store when a tier is picked; undefined for unknown keys.
export function redisSizeForTier(key: unknown): RedisSize | undefined {
  return REDIS_TIERS.find(({ tier }) => tier === key);
}

// Tiers a cache can have: every tier but None, which means no cache.
export const isRedisTier = (key: string) =>
  REDIS_TIERS.some(({ tier, storageGib }) => tier === key && storageGib > 0);

// Rows are numbered once there is more than one cache to tell apart.
export const redisInstanceLabel = (index: number, count: number) =>
  count > 1 ? `Redis Cache ${index + 1}` : 'Redis Cache';

// How the cost of one cache is derived; null for a cache of no size.
export function redisFormula(
  storageGib: number,
  hours: number,
  cost: number,
  label = 'Redis',
): FormulaLine | null {
  if (storageGib <= 0) return null;
  const blocks = storageGib / STORAGE_BLOCK_SIZE_GIB;
  return {
    label,
    expression: `${storageGib} GiB ÷ ${STORAGE_BLOCK_SIZE_GIB} = ${formatNumber(blocks, 2)} blocks × ${BLOCK_RATE_LABEL} × ${hours} h`,
    result: cost,
  };
}

export const redisTierOptionsAtom = atom<RedisTierOption[]>((get) =>
  redisTierOptions(get(timeConsumptionState), get(costPrecisionAtom)),
);
redisTierOptionsAtom.debugLabel = 'redisTierOptionsAtom';
