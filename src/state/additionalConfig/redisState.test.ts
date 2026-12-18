import { createStore } from 'jotai';
import { describe, expect, test } from 'vite-plus/test';
import {
  addRedisAtom,
  MAX_REDIS_INSTANCES,
  redisInstancesState,
  removeRedisAtom,
  updateRedisAtom,
} from './redisState';

describe('redis cache actions', () => {
  test('a new cache starts at the smallest tier', () => {
    const store = createStore();
    store.set(addRedisAtom, 'a');
    expect(store.get(redisInstancesState)).toEqual([
      { id: 'a', tier: 'Standard1', storageGib: 182 },
    ]);
  });

  test('change and remove one cache without touching the others', () => {
    const store = createStore();
    store.set(addRedisAtom, 'a');
    store.set(addRedisAtom, 'b');
    store.set(updateRedisAtom, {
      id: 'b',
      size: { tier: 'Premium1', storageGib: 1903 },
    });
    store.set(removeRedisAtom, 'a');
    expect(store.get(redisInstancesState)).toEqual([
      { id: 'b', tier: 'Premium1', storageGib: 1903 },
    ]);
  });

  test('stops at the cache limit', () => {
    const store = createStore();
    for (let i = 0; i <= MAX_REDIS_INSTANCES; i++) store.set(addRedisAtom);
    expect(store.get(redisInstancesState)).toHaveLength(MAX_REDIS_INSTANCES);
  });
});
