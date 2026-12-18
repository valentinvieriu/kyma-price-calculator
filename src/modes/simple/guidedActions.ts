import { atom } from 'jotai';
import {
  configSnapshotAtom,
  type ConfigSnapshot,
} from '../../state/configSnapshot';
import { historyPushAtom } from '../../state/modeState';
import {
  type GuidedAnswers,
  type GuidedOrigin,
  guidedAnswersAtom,
  guidedViewAtom,
  restoreGuidedAnswersAtom,
  startingAnswers,
} from './guidedState';

export const chooseOriginAtom = atom(null, (get, set, origin: GuidedOrigin) => {
  const current = get(guidedAnswersAtom);
  if (current) {
    set(guidedAnswersAtom, { ...current, origin });
    return false;
  }
  // Back should return to the start, preserving any previous estimate.
  set(historyPushAtom);
  set(guidedAnswersAtom, startingAnswers(origin));
  set(guidedViewAtom, 'form');
  return true;
});

export const reviewGuidedAtom = atom(null, (get, set) => {
  if (!get(guidedAnswersAtom)) return;
  set(historyPushAtom);
  set(guidedViewAtom, 'result');
});

export interface GuidedBackup {
  answers: GuidedAnswers;
  snapshot: ConfigSnapshot;
  view: 'form' | 'result';
}

export const startOverAtom = atom(null, (get, set): GuidedBackup | null => {
  const answers = get(guidedAnswersAtom);
  if (!answers) return null;
  const previous = {
    answers,
    snapshot: get(configSnapshotAtom),
    view: get(guidedViewAtom),
  };
  set(guidedAnswersAtom, null);
  set(guidedViewAtom, 'form');
  return previous;
});

export const undoStartOverAtom = atom(
  null,
  (get, set, previous: GuidedBackup) => {
    if (get(guidedAnswersAtom)) return;
    set(historyPushAtom);
    // When Advanced has changed the configuration, reapplying the answers
    // would discard those edits. Restore both parts as a link does.
    set(configSnapshotAtom, previous.snapshot);
    set(restoreGuidedAnswersAtom, previous.answers);
    set(guidedViewAtom, previous.view);
  },
);
