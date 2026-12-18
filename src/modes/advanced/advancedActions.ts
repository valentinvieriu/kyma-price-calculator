import { atom } from 'jotai';
import {
  configSnapshotAtom,
  isDefaultSnapshot,
} from '../../state/configSnapshot';
import { historyPushAtom } from '../../state/modeState';
import {
  resetEstimateAtom,
  undoResetEstimateAtom,
} from '../../state/resetEstimateState';

// A reset and its Undo are both checkpoints for browser Back.
export const resetWithHistoryAtom = atom(
  null,
  (get, set, action: 'reset' | 'undo') => {
    const wasDefault = isDefaultSnapshot(get(configSnapshotAtom));
    set(action === 'reset' ? resetEstimateAtom : undoResetEstimateAtom);
    // Inspecting a scenario alone never changes the link. A pending push
    // would otherwise turn the next ordinary field edit into a checkpoint.
    if (wasDefault !== isDefaultSnapshot(get(configSnapshotAtom))) {
      set(historyPushAtom);
    }
  },
);
