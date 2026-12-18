import { createStore } from 'jotai';
import { expect, test } from 'vite-plus/test';
import { configSnapshotAtom } from '../../state/configSnapshot';
import { totalCostsAtom } from '../../state/costState';
import { timeConsumptionState } from '../../state/additionalConfig/timeConsumptionState';
import { nfsGiBQuantityState } from '../../state/storage/nfsGiBQuantityState';
import { historyPushRequestsAtom } from '../../state/modeState';
import {
  guidedAnswersAtom,
  guidedInSyncAtom,
  guidedViewAtom,
} from './guidedState';
import {
  chooseOriginAtom,
  reviewGuidedAtom,
  startOverAtom,
  undoStartOverAtom,
} from './guidedActions';

test('Undo after Start Over restores the reviewed estimate including Advanced changes', () => {
  const store = createStore();
  store.set(chooseOriginAtom, 'cloud-foundry');
  store.set(reviewGuidedAtom);
  store.set(timeConsumptionState, 168);
  store.set(nfsGiBQuantityState, 32);
  const answers = store.get(guidedAnswersAtom);
  const snapshot = store.get(configSnapshotAtom);
  const total = store.get(totalCostsAtom);
  expect(store.get(guidedInSyncAtom)).toBe(false);

  const backup = store.set(startOverAtom);
  expect(store.get(guidedAnswersAtom)).toBeNull();
  expect(store.get(guidedViewAtom)).toBe('form');
  store.set(undoStartOverAtom, backup!);
  expect(store.get(guidedViewAtom)).toBe('result');
  expect(store.get(guidedAnswersAtom)).toEqual(answers);
  expect(store.get(configSnapshotAtom)).toEqual(snapshot);
  expect(store.get(totalCostsAtom)).toEqual(total);
  expect(store.get(guidedInSyncAtom)).toBe(false);
  expect(store.get(historyPushRequestsAtom)).toBe(3);
});
