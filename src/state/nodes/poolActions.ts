import { atom } from 'jotai';
import config from '../../config.json';
import {
  additionalMachineSetupState,
  createMachineSetup,
  MachineSetup,
} from './machineSetupState';

// Appends a worker pool with the default size. The id is generated unless given.
export const addPoolAtom = atom(null, (_get, set, id?: string) => {
  set(additionalMachineSetupState, (prev) =>
    prev.concat(
      createMachineSetup(
        id ?? crypto.randomUUID(),
        config.nodeConfig.AutoScalerMin.DefaultWorkerNodes,
      ),
    ),
  );
});
addPoolAtom.debugLabel = 'addPoolAtom';

// Replaces the additional pool with the machine's id; others stay untouched.
export const updatePoolAtom = atom(null, (_get, set, machine: MachineSetup) => {
  set(additionalMachineSetupState, (prev) =>
    prev.map((m) => (m.id === machine.id ? machine : m)),
  );
});
updatePoolAtom.debugLabel = 'updatePoolAtom';

export const removePoolAtom = atom(null, (_get, set, id: string) => {
  set(additionalMachineSetupState, (prev) => prev.filter((m) => m.id !== id));
});
removePoolAtom.debugLabel = 'removePoolAtom';

// Inserts a copy of the source pool under a new id, right after it; a copy of
// the base pool becomes the first additional pool.
export const clonePoolAtom = atom(
  null,
  (_get, set, { source, id }: { source: MachineSetup; id?: string }) => {
    const copy = { ...source, id: id ?? crypto.randomUUID() };
    set(additionalMachineSetupState, (prev) => {
      const index = prev.findIndex((m) => m.id === source.id);
      return [...prev.slice(0, index + 1), copy, ...prev.slice(index + 1)];
    });
  },
);
clonePoolAtom.debugLabel = 'clonePoolAtom';
