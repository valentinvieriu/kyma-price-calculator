import { createStore } from 'jotai';
import { expect, test } from 'vite-plus/test';
import { configSnapshotAtom } from '../../state/configSnapshot';
import { timeConsumptionState } from '../../state/additionalConfig/timeConsumptionState';
import { historyPushRequestsAtom, modeAtom } from '../../state/modeState';
import { guidedAnswersAtom, startingAnswers } from './guidedState';
import { chooseOriginAtom } from './guidedActions';

test('choosing a workload opens Guided once and keeps pricing and subsequent edits', () => {
  const store = createStore();
  store.set(timeConsumptionState, 168);
  store.set(chooseOriginAtom, 'cloud-foundry');
  expect(store.get(modeAtom)).toBe('simple');
  expect(store.get(timeConsumptionState)).toBe(168);
  const answers = { ...startingAnswers('cloud-foundry'), dataGib: 250 };
  store.set(guidedAnswersAtom, answers);
  const snapshot = store.get(configSnapshotAtom);
  store.set(chooseOriginAtom, 'new');
  expect(store.get(guidedAnswersAtom)).toEqual(answers);
  expect(store.get(configSnapshotAtom)).toEqual(snapshot);
  expect(store.get(historyPushRequestsAtom)).toBe(1);
});
