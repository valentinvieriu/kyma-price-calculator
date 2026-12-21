import { atom } from 'jotai';
import { historyPushAtom, modeAtom } from '../../state/modeState';
import { guidedAnswersAtom, startingAnswers } from './guidedState';
import type { ApplicationImport } from './suggestApplications';

export const startApplicationsAtom = atom(null, (get, set) => {
  if (get(guidedAnswersAtom)) return;
  // Back should return to the start, preserving any previous estimate.
  set(historyPushAtom);
  set(modeAtom, 'simple');
  set(guidedAnswersAtom, startingAnswers());
});

// Confirming a replacement is a checkpoint. Changing the draft or cancelling
// never writes the estimate and Back restores the previous application list.
export const importApplicationsAtom = atom(
  null,
  (get, set, changes: ApplicationImport) => {
    const current = get(guidedAnswersAtom);
    if (!current || !changes.apps.length) return;
    const next = { ...current, ...changes };
    if (JSON.stringify(current) === JSON.stringify(next)) return;
    set(historyPushAtom);
    set(guidedAnswersAtom, next);
  },
);
