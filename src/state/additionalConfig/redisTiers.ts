import { atom } from 'jotai';
import config from '../../config.json';
import calculateAdditionalCosts from '../../calculatorFunctions/additionalConfig/calculateAdditionalCosts';
import { STORAGE_BLOCK_SIZE_GIB } from '../../calculatorFunctions/storageCosts/storageBlocks';
import { BLOCK_RATE_LABEL } from '../../calculatorFunctions/storageCosts/storageRowView';
import type { FormulaLine } from '../../components/common/Formula';
import { type CostPrecision, formatCU, formatNumber } from '../../utils/format';
import { costPrecisionAtom } from '../displaySettings';
import { additionalCostsAtom } from '../costState';
import { redisState, type RedisSize } from './redisState';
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

// How the Redis cost is derived; null when no Redis is selected.
export function redisFormula(
  storageGib: number,
  hours: number,
  cost: number,
): FormulaLine | null {
  if (storageGib <= 0) return null;
  const blocks = storageGib / STORAGE_BLOCK_SIZE_GIB;
  return {
    label: 'Redis',
    expression: `${storageGib} GiB ÷ ${STORAGE_BLOCK_SIZE_GIB} = ${formatNumber(blocks, 2)} blocks × ${BLOCK_RATE_LABEL} × ${hours} h`,
    result: cost,
  };
}

export const redisTierOptionsAtom = atom<RedisTierOption[]>((get) =>
  redisTierOptions(get(timeConsumptionState), get(costPrecisionAtom)),
);
redisTierOptionsAtom.debugLabel = 'redisTierOptionsAtom';

export const redisFormulaAtom = atom<FormulaLine | null>((get) =>
  redisFormula(
    get(redisState).storageGib,
    get(timeConsumptionState),
    get(additionalCostsAtom),
  ),
);
redisFormulaAtom.debugLabel = 'redisFormulaAtom';
