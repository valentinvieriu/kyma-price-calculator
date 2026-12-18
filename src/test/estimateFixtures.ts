import config from '../config.json';
import type { RedisInstance } from '../state/additionalConfig/redisState';
import type { StorageItems, StorageKind } from '../state/storage/storageItems';

// Storage lists from plain sizes, with ids derived from the position.
export const storageOf = (
  sizes: Partial<Record<StorageKind, number[]>>,
): StorageItems => {
  const items = (kind: StorageKind) =>
    (sizes[kind] ?? []).map((gib, index) => ({ id: `${kind}-${index}`, gib }));
  return {
    persistent: items('persistent'),
    nfs: items('nfs'),
    snapshot: items('snapshot'),
  };
};

// Redis caches from tier keys.
export const redisOf = (...tiers: string[]): RedisInstance[] =>
  tiers.map((key, index) => ({
    id: `redis-${index}`,
    tier: key,
    storageGib: config.RedisCosts.Tiers.find((tier) => tier.key === key)!
      .storageGib,
  }));
