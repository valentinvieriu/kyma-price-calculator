import { atom } from 'jotai';
import config from '../../config.json';

// Each kind is a list because a cluster has as many volumes, shares and
// snapshots as its applications ask for, and each one is billed in whole
// blocks on its own (see calculateStorageCosts).
export type StorageKind = 'persistent' | 'nfs' | 'snapshot';

export const STORAGE_KINDS: readonly StorageKind[] = [
  'persistent',
  'nfs',
  'snapshot',
];

export interface StorageItem {
  // Stable across edits, so a row keeps its React identity and its focus.
  id: string;
  // The size as requested, not rounded to blocks.
  gib: number;
}

export type StorageItems = Record<StorageKind, StorageItem[]>;

// Range, new-item size and item limit of each kind.
export const STORAGE_SETTINGS = {
  persistent: config.Storage,
  nfs: config.NFSStorage,
  snapshot: config.SnapshotStorage,
} as const satisfies Record<StorageKind, unknown>;

export const EMPTY_STORAGE: StorageItems = {
  persistent: [],
  nfs: [],
  snapshot: [],
};

export const storageItemsState = atom<StorageItems>(EMPTY_STORAGE);
storageItemsState.debugLabel = 'storageItemsState';

// Requested sizes per kind, the input of the storage price.
export function storageSizes(
  items: StorageItems,
): Record<StorageKind, number[]> {
  return {
    persistent: items.persistent.map(({ gib }) => gib),
    nfs: items.nfs.map(({ gib }) => gib),
    snapshot: items.snapshot.map(({ gib }) => gib),
  };
}

export const storageSizesAtom = atom((get) =>
  storageSizes(get(storageItemsState)),
);
storageSizesAtom.debugLabel = 'storageSizesAtom';

export const canAddStorageItem = (items: StorageItems, kind: StorageKind) =>
  items[kind].length < STORAGE_SETTINGS[kind].MaxItems;

// Appends an item of the kind's default size, unless the kind is full. The id
// is generated unless given.
export const addStorageItemAtom = atom(
  null,
  (get, set, { kind, id }: { kind: StorageKind; id?: string }) => {
    const items = get(storageItemsState);
    if (!canAddStorageItem(items, kind)) return;
    set(storageItemsState, {
      ...items,
      [kind]: items[kind].concat({
        id: id ?? crypto.randomUUID(),
        gib: STORAGE_SETTINGS[kind].Default,
      }),
    });
  },
);
addStorageItemAtom.debugLabel = 'addStorageItemAtom';

export const updateStorageItemAtom = atom(
  null,
  (
    get,
    set,
    { kind, id, gib }: { kind: StorageKind; id: string; gib: number },
  ) => {
    const items = get(storageItemsState);
    set(storageItemsState, {
      ...items,
      [kind]: items[kind].map((item) =>
        item.id === id ? { ...item, gib } : item,
      ),
    });
  },
);
updateStorageItemAtom.debugLabel = 'updateStorageItemAtom';

export const removeStorageItemAtom = atom(
  null,
  (get, set, { kind, id }: { kind: StorageKind; id: string }) => {
    const items = get(storageItemsState);
    set(storageItemsState, {
      ...items,
      [kind]: items[kind].filter((item) => item.id !== id),
    });
  },
);
removeStorageItemAtom.debugLabel = 'removeStorageItemAtom';
