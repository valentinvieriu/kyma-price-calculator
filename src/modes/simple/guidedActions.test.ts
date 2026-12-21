import { createStore } from 'jotai';
import { expect, test } from 'vite-plus/test';
import { configSnapshotAtom } from '../../state/configSnapshot';
import { timeConsumptionState } from '../../state/additionalConfig/timeConsumptionState';
import { historyPushRequestsAtom, modeAtom } from '../../state/modeState';
import { guidedAnswersAtom, startingAnswers } from './guidedState';
import { suggestApplications, IMPORT_PROMPTS } from './suggestApplications';
import { importApplicationsAtom, startApplicationsAtom } from './guidedActions';

test('starting with applications opens Guided once and keeps pricing and subsequent edits', () => {
  const store = createStore();
  store.set(timeConsumptionState, 168);
  store.set(startApplicationsAtom);
  expect(store.get(modeAtom)).toBe('simple');
  expect(store.get(timeConsumptionState)).toBe(168);
  const answers = { ...startingAnswers(), dataGib: 250 };
  store.set(guidedAnswersAtom, answers);
  const snapshot = store.get(configSnapshotAtom);
  store.set(startApplicationsAtom);
  expect(store.get(guidedAnswersAtom)).toEqual(answers);
  expect(store.get(configSnapshotAtom)).toEqual(snapshot);
  expect(store.get(historyPushRequestsAtom)).toBe(1);
});

test('accepting an import checkpoints the previous applications and preserves pricing', () => {
  const store = createStore();
  store.set(timeConsumptionState, 168);
  store.set(startApplicationsAtom);
  const changes = suggestApplications(IMPORT_PROMPTS[1].text)!.changes;
  store.set(importApplicationsAtom, changes);
  expect(store.get(historyPushRequestsAtom)).toBe(2);
  expect(store.get(guidedAnswersAtom)).toMatchObject({
    priority: 'cost',
    loadPercent: 12,
    peakFactor: 3,
  });
  expect(store.get(configSnapshotAtom)).toMatchObject({
    hoursPerMonth: 168,
    storage: { volumes: [48, 16] },
  });
  store.set(importApplicationsAtom, changes);
  expect(store.get(historyPushRequestsAtom)).toBe(2);
});
