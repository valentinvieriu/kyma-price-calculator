import { atom } from 'jotai';
import { DEFAULT_SNAPSHOT, configSnapshotAtom } from './configSnapshot';
import { selectedScenarioAtom } from './scenarioState';

// Back to the default configuration, inspecting the estimate again.
export const resetEstimateAtom = atom(null, (_get, set) => {
  set(configSnapshotAtom, DEFAULT_SNAPSHOT);
  set(selectedScenarioAtom, 'estimated');
});
resetEstimateAtom.debugLabel = 'resetEstimateAtom';
