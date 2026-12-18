import { atom } from 'jotai';
import { historyPushAtom, modeAtom } from '../../state/modeState';
import {
  type GuidedOrigin,
  guidedAnswersAtom,
  startingAnswers,
} from './guidedState';

export const chooseOriginAtom = atom(null, (get, set, origin: GuidedOrigin) => {
  if (get(guidedAnswersAtom)) return;
  // Back should return to the start, preserving any previous estimate.
  set(historyPushAtom);
  set(modeAtom, 'simple');
  set(guidedAnswersAtom, startingAnswers(origin));
});
