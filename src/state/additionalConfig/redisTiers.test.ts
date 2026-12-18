import { createStore } from 'jotai';
import { describe, expect, test } from 'vite-plus/test';
import { redisState } from './redisState';
import { timeConsumptionState } from './timeConsumptionState';
import {
  REDIS_TIERS,
  redisFormula,
  redisFormulaAtom,
  redisSizeForTier,
  redisTierOptions,
  redisTierOptionsAtom,
} from './redisTiers';

describe('redis tiers', () => {
  test('lists every configured tier with size and price', () => {
    const options = redisTierOptions(720);
    expect(options.map(({ key }) => key)).toEqual(
      REDIS_TIERS.map(({ tier }) => tier),
    );
    expect(options[0]).toEqual({ key: 'None', additionalText: undefined });
    // 182 GiB / 32 * 0.02 CU/h * 720 h = 81.9 CU
    expect(options[1]).toEqual({
      key: 'Standard1',
      additionalText: '182 GiB · 82 CU',
    });
  });

  test('prices tiers for the running hours', () => {
    expect(redisTierOptions(24)[1].additionalText).toBe('182 GiB · 3 CU');
    expect(redisTierOptions(24, 'full')[1].additionalText).toBe(
      '182 GiB · 2,73 CU',
    );
  });

  test('resolves a tier key to its size', () => {
    expect(redisSizeForTier('Standard2')).toEqual({
      tier: 'Standard2',
      storageGib: 364,
    });
    expect(redisSizeForTier('nope')).toBeUndefined();
    expect(redisSizeForTier(undefined)).toBeUndefined();
  });
});

describe('redisFormula', () => {
  test('is absent without Redis', () => {
    expect(redisFormula(0, 720, 0)).toBeNull();
  });

  test('shows the fractional block count', () => {
    expect(redisFormula(182, 720, 81.9)).toEqual({
      label: 'Redis',
      expression: '182 GiB ÷ 32 = 5,69 blocks × 0,02 CU/h × 720 h',
      result: 81.9,
    });
  });
});

describe('redis atoms', () => {
  test('follow the selected tier and running hours', () => {
    const store = createStore();
    expect(store.get(redisFormulaAtom)).toBeNull();
    store.set(redisState, { tier: 'Standard1', storageGib: 182 });
    store.set(timeConsumptionState, 24);
    expect(store.get(redisFormulaAtom)?.result).toBeCloseTo(2.73, 2);
    expect(store.get(redisTierOptionsAtom)[1].additionalText).toBe(
      '182 GiB · 3 CU',
    );
  });
});
