import { createStore } from 'jotai';
import { describe, expect, test } from 'vite-plus/test';
import { timeConsumptionState } from './timeConsumptionState';
import {
  isRedisTier,
  REDIS_TIERS,
  redisFormula,
  redisInstanceLabel,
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

describe('redis caches', () => {
  test('None is no tier a cache can have', () => {
    expect(isRedisTier('None')).toBe(false);
    expect(isRedisTier('Premium6')).toBe(true);
    expect(isRedisTier('nope')).toBe(false);
  });

  test('are numbered once there are several', () => {
    expect(redisInstanceLabel(0, 1)).toBe('Redis Cache');
    expect(redisInstanceLabel(1, 2)).toBe('Redis Cache 2');
  });

  test('a formula can carry the cache name', () => {
    expect(redisFormula(182, 720, 81.9, 'Redis Cache 2')?.label).toBe(
      'Redis Cache 2',
    );
  });
});

describe('redis atoms', () => {
  test('price the tier options for the running hours', () => {
    const store = createStore();
    store.set(timeConsumptionState, 24);
    expect(store.get(redisTierOptionsAtom)[1].additionalText).toBe(
      '182 GiB · 3 CU',
    );
  });
});
