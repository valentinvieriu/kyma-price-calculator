import { createStore } from 'jotai';
import { describe, expect, test } from 'vite-plus/test';
import config from '../../config.json';
import {
  addStorageItemAtom,
  removeStorageItemAtom,
  storageItemsState,
  storageSizesAtom,
  updateStorageItemAtom,
} from './storageItems';

describe('storage item actions', () => {
  test('add, resize and remove one item without touching the others', () => {
    const store = createStore();
    store.set(addStorageItemAtom, { kind: 'persistent', id: 'a' });
    store.set(addStorageItemAtom, { kind: 'persistent', id: 'b' });
    store.set(addStorageItemAtom, { kind: 'nfs', id: 'c' });
    store.set(updateStorageItemAtom, { kind: 'persistent', id: 'b', gib: 100 });
    expect(store.get(storageSizesAtom)).toEqual({
      persistent: [config.Storage.Default, 100],
      nfs: [config.NFSStorage.Default],
      snapshot: [],
    });

    store.set(removeStorageItemAtom, { kind: 'persistent', id: 'a' });
    expect(store.get(storageItemsState).persistent).toEqual([
      { id: 'b', gib: 100 },
    ]);
    expect(store.get(storageItemsState).nfs).toHaveLength(1);
  });

  test('stops at the item limit of the kind', () => {
    const store = createStore();
    for (let i = 0; i <= config.SnapshotStorage.MaxItems; i++)
      store.set(addStorageItemAtom, { kind: 'snapshot' });
    expect(store.get(storageItemsState).snapshot).toHaveLength(
      config.SnapshotStorage.MaxItems,
    );
  });
});
