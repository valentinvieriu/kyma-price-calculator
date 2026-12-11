import { atom } from 'jotai';
import { LANDING_MODE, Mode } from '../modes/modes';
import type { UsageStatementV1 } from '../modes/explain/usageStatement';

// Why the link the page was opened with could not be used as it is.
// missing: nothing to explain in it. invalid: a part that cannot be read.
// unsupported: a statement of a newer version than this page understands.
export type LinkProblem = 'missing' | 'invalid' | 'unsupported';

// What the page says when a configuration cannot be decoded.
export const CONFIG_UNREADABLE =
  'The configuration in the link could not be read.';

const currentModeAtom = atom<Mode>(LANDING_MODE);

// Set after a link has been read; see urlSync.
export const linkProblemAtom = atom<LinkProblem | null>(null);
linkProblemAtom.debugLabel = 'linkProblemAtom';

// One sentence per thing wrong with the link, for the person who has to fix
// it at the source.
export const linkProblemDetailsAtom = atom<string[]>([]);
linkProblemDetailsAtom.debugLabel = 'linkProblemDetailsAtom';

// The bill an explanation is about, when the link carries one instead of a
// configuration.
export const explainUsageAtom = atom<UsageStatementV1 | null>(null);
explainUsageAtom.debugLabel = 'explainUsageAtom';

// Whether that bill came with the configuration of its cluster (the page
// then compares the bill with the cluster's range). The configuration itself
// is the page's configuration, see configSnapshotAtom.
export const explainBillHasConfigAtom = atom(false);
explainBillHasConfigAtom.debugLabel = 'explainBillHasConfigAtom';

// Setting the mode is navigating inside the app, which leaves any problem
// with the link that opened the page, and a bill being explained, behind.
export const modeAtom = atom(
  (get) => get(currentModeAtom),
  (_get, set, mode: Mode) => {
    set(linkProblemAtom, null);
    set(linkProblemDetailsAtom, []);
    if (mode !== 'explain') {
      set(explainUsageAtom, null);
      set(explainBillHasConfigAtom, false);
    }
    set(currentModeAtom, mode);
  },
);
modeAtom.debugLabel = 'modeAtom';

const historyPushCountAtom = atom(0);

// Counted by urlSync. Ask for the next change to the link to add a history
// entry, so Back returns to what was shown before it.
export const historyPushRequestsAtom = atom((get) => get(historyPushCountAtom));

export const historyPushAtom = atom(null, (get, set) => {
  set(historyPushCountAtom, get(historyPushCountAtom) + 1);
});
historyPushAtom.debugLabel = 'historyPushAtom';
