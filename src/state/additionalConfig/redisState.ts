import { atom } from 'jotai';
import config from '../../config.json';

export interface RedisSize {
  tier: string;
  storageGib: number;
}

// One Redis cache provisioned by Kyma. A cluster can run several, each billed
// by its own tier.
export interface RedisInstance extends RedisSize {
  // Stable across edits, so a row keeps its React identity and its focus.
  id: string;
}

export const MAX_REDIS_INSTANCES = config.RedisCosts.MaxInstances;

// The tier a new cache starts with: the smallest one, as None is no cache.
export const DEFAULT_REDIS_TIER = config.RedisCosts.Tiers[1];

export const redisInstancesState = atom<RedisInstance[]>([]);
redisInstancesState.debugLabel = 'redisInstancesState';

// Appends a cache of the smallest tier, unless the limit is reached. The id is
// generated unless given.
export const addRedisAtom = atom(null, (get, set, id?: string) => {
  const instances = get(redisInstancesState);
  if (instances.length >= MAX_REDIS_INSTANCES) return;
  set(
    redisInstancesState,
    instances.concat({
      id: id ?? crypto.randomUUID(),
      tier: DEFAULT_REDIS_TIER.key,
      storageGib: DEFAULT_REDIS_TIER.storageGib,
    }),
  );
});
addRedisAtom.debugLabel = 'addRedisAtom';

export const updateRedisAtom = atom(
  null,
  (_get, set, { id, size }: { id: string; size: RedisSize }) => {
    set(redisInstancesState, (prev) =>
      prev.map((instance) =>
        instance.id === id ? { ...instance, ...size } : instance,
      ),
    );
  },
);
updateRedisAtom.debugLabel = 'updateRedisAtom';

export const removeRedisAtom = atom(null, (_get, set, id: string) => {
  set(redisInstancesState, (prev) =>
    prev.filter((instance) => instance.id !== id),
  );
});
removeRedisAtom.debugLabel = 'removeRedisAtom';
