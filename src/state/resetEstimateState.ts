import { atom } from 'jotai';
import {
  hasNetworkPreviewAtom,
  networkPreviewAtom,
  NO_NETWORK_PREVIEW,
  type NetworkPreview,
} from './architecture';
import {
  ConfigSnapshot,
  DEFAULT_SNAPSHOT,
  configSnapshotAtom,
  isDefaultSnapshot,
} from './configSnapshot';
import { CostScenario } from './costState';
import { selectedScenarioAtom } from './scenarioState';

interface ResetBackup {
  snapshot: ConfigSnapshot;
  scenario: CostScenario;
  preview: NetworkPreview;
}

// What the last reset threw away, kept so it can be undone.
const resetBackupAtom = atom<ResetBackup | null>(null);
resetBackupAtom.debugLabel = 'resetBackupAtom';

// Whether a reset can currently be undone. Only while the page still sits at
// the defaults the reset produced: once the user edits anything, restoring
// the backup would silently discard those edits.
export const canUndoResetAtom = atom((get) => {
  if (get(resetBackupAtom) === null) return false;
  return (
    isDefaultSnapshot(get(configSnapshotAtom)) &&
    get(selectedScenarioAtom) === 'estimated' &&
    !get(hasNetworkPreviewAtom)
  );
});
canUndoResetAtom.debugLabel = 'canUndoResetAtom';

// Back to the default configuration, inspecting the estimate again. A
// configuration that is already the default leaves nothing to undo.
export const resetEstimateAtom = atom(null, (get, set) => {
  const snapshot = get(configSnapshotAtom);
  const scenario = get(selectedScenarioAtom);
  const preview = get(networkPreviewAtom);
  const changed =
    !isDefaultSnapshot(snapshot) ||
    scenario !== 'estimated' ||
    get(hasNetworkPreviewAtom);
  set(resetBackupAtom, changed ? { snapshot, scenario, preview } : null);
  set(configSnapshotAtom, DEFAULT_SNAPSHOT);
  set(selectedScenarioAtom, 'estimated');
  set(networkPreviewAtom, NO_NETWORK_PREVIEW);
});
resetEstimateAtom.debugLabel = 'resetEstimateAtom';

export const undoResetEstimateAtom = atom(null, (get, set) => {
  const backup = get(resetBackupAtom);
  if (backup === null) return;
  set(configSnapshotAtom, backup.snapshot);
  set(selectedScenarioAtom, backup.scenario);
  set(networkPreviewAtom, backup.preview);
  set(resetBackupAtom, null);
});
undoResetEstimateAtom.debugLabel = 'undoResetEstimateAtom';

// Drops the backup, e.g. when the undo offer times out.
export const dismissResetUndoAtom = atom(null, (_get, set) => {
  set(resetBackupAtom, null);
});
dismissResetUndoAtom.debugLabel = 'dismissResetUndoAtom';
