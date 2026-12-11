import { createStore } from 'jotai';
import {
  configSnapshotAtom,
  decodeSnapshot,
  DEFAULT_SNAPSHOT,
  encodeSnapshot,
  isDefaultSnapshot,
} from './configSnapshot';
import {
  CONFIG_UNREADABLE,
  explainBillHasConfigAtom,
  explainUsageAtom,
  historyPushRequestsAtom,
  LinkProblem,
  linkProblemAtom,
  linkProblemDetailsAtom,
  modeAtom,
} from './modeState';
import { buildHash, parseHash } from './urlState';
import {
  decodeAnswers,
  encodeAnswers,
  guidedAnswersAtom,
  guidedSnapshot,
  guidedViewAtom,
  restoreGuidedAnswersAtom,
} from '../modes/simple/guidedState';
import { scrollPageToTop } from '../utils/pageScroller';
import { parseUsage, UsageStatementV1 } from '../modes/explain/usageStatement';

type Store = ReturnType<typeof createStore>;

// The mode and the configuration live in the URL hash (static hosting, never
// sent to a server), so any estimate can be bookmarked or shared as a link,
// and another service can link straight into a mode.
export function syncConfigWithUrl(store: Store) {
  let reading = false;
  // The usage statement as the link has it, so the hash keeps it byte for byte.
  let usageLink: string | null = null;
  // Likewise the configuration that came with a bill: of it only the pools
  // are used, and the link keeps all of it.
  let billConfigLink: string | null = null;
  // What the page showed right after reading, to tell later edits from it.
  let readSnapshot = store.get(configSnapshotAtom);
  let readAnswers = store.get(guidedAnswersAtom);
  let pushesHandled = store.get(historyPushRequestsAtom);

  const currentHash = () => {
    const mode = store.get(modeAtom);
    const snapshot = store.get(configSnapshotAtom);
    const answers = store.get(guidedAnswersAtom);
    const usage =
      mode === 'explain' && store.get(explainUsageAtom) ? usageLink : null;
    const billConfig =
      usage && store.get(explainBillHasConfigAtom) ? billConfigLink : null;
    const guide = mode === 'simple' && answers ? encodeAnswers(answers) : null;
    const view =
      guide && store.get(guidedViewAtom) === 'result' ? 'result' : null;
    // The default configuration is left out, unless the link would then
    // stand for another one: an explanation always says what it explains,
    // and answers alone open the estimate they produce.
    const impliesDefault = mode !== 'explain' && !guide;
    return buildHash({
      mode,
      usage,
      config: usage
        ? billConfig
        : impliesDefault && isDefaultSnapshot(snapshot)
          ? null
          : encodeSnapshot(snapshot),
      guide,
      view,
    });
  };

  // The link is the whole state: one without a configuration means the
  // default one.
  const read = () => {
    const { mode, usage, config, guide, view } = parseHash(
      window.location.hash,
    );
    const decoded = config ? decodeSnapshot(config) : null;
    const answers = mode === 'simple' && guide ? decodeAnswers(guide) : null;

    // Whatever cannot be read is said, never silently replaced by defaults:
    // an explanation of the default cluster would pass for someone's bill.
    let problem: LinkProblem | null = null;
    let details: string[] = [];
    let statement: UsageStatementV1 | null = null;
    if (mode === 'explain' && usage) {
      const parsed = parseUsage(usage);
      if (parsed.ok && config && !decoded) {
        // A bill with a configuration that cannot be read is refused like
        // any other unreadable configuration, not shown without it.
        problem = 'invalid';
        details = [CONFIG_UNREADABLE];
      } else if (parsed.ok) statement = parsed.statement;
      else {
        problem = parsed.problem;
        details = parsed.details;
      }
    } else if (config && !decoded) {
      problem = 'invalid';
      details = [CONFIG_UNREADABLE];
    } else if (guide && mode === 'simple' && !answers) {
      problem = 'invalid';
      details = ['The answers in the link could not be read.'];
    } else if (mode === 'explain' && !config) {
      problem = 'missing';
    }

    reading = true;
    try {
      store.set(modeAtom, mode);
      store.set(linkProblemAtom, problem);
      store.set(linkProblemDetailsAtom, details);
      usageLink = statement ? usage : null;
      billConfigLink = statement && decoded ? config : null;
      store.set(explainBillHasConfigAtom, !!(statement && decoded));
      store.set(explainUsageAtom, statement);
      store.set(
        configSnapshotAtom,
        // A link with only the answers, e.g. from a tool that knows what
        // someone runs today, opens the estimate those answers produce.
        decoded ?? (answers ? guidedSnapshot(answers) : DEFAULT_SNAPSHOT),
      );
      // Outside the guided mode its answers stay as they are, so switching
      // back to it continues where it was left.
      if (mode === 'simple') {
        store.set(restoreGuidedAnswersAtom, answers);
        // The result needs answers to show.
        store.set(
          guidedViewAtom,
          answers && view === 'result' ? 'result' : 'form',
        );
      }
    } finally {
      reading = false;
    }
    readSnapshot = store.get(configSnapshotAtom);
    readAnswers = store.get(guidedAnswersAtom);

    // Drop the unreadable part from the address, so a reload or a copy of it
    // does not carry it on. An explanation keeps its link: it refuses to
    // show anything else, and the link is what the sender needs to inspect.
    if (problem && mode !== 'explain') {
      const hash = currentHash();
      if (hash !== window.location.hash) {
        const { pathname, search } = window.location;
        window.history.replaceState(null, '', `${pathname}${search}${hash}`);
      }
    }
  };

  const write = () => {
    if (reading) return;
    // Changing anything is moving on from a problem with the link.
    if (
      store.get(configSnapshotAtom) !== readSnapshot ||
      store.get(guidedAnswersAtom) !== readAnswers
    ) {
      store.set(linkProblemAtom, null);
      store.set(linkProblemDetailsAtom, []);
    }
    const mode = store.get(modeAtom);
    const hash = currentHash();
    if (hash === window.location.hash) return;

    const { pathname, search } = window.location;
    const url = `${pathname}${search}${hash}`;
    const modeChanged = parseHash(window.location.hash).mode !== mode;
    // Switching mode is navigation, so Back returns to the previous mode;
    // editing only updates the current entry, unless someone asked for a
    // step Back can return to (before a reset, say).
    const pushes = store.get(historyPushRequestsAtom);
    if (modeChanged || pushes !== pushesHandled) {
      window.history.pushState(null, '', url);
      pushesHandled = pushes;
      // A mode is a page of its own: start it at the top.
      if (modeChanged) scrollPageToTop();
    } else {
      window.history.replaceState(null, '', url);
    }
  };

  read();
  // Back, Forward, and links pasted into the open tab. Not fired by the
  // history calls above.
  window.addEventListener('hashchange', read);
  const unsubscribe = [
    modeAtom,
    configSnapshotAtom,
    guidedAnswersAtom,
    guidedViewAtom,
  ].map((atom) => store.sub(atom, write));

  return () => {
    window.removeEventListener('hashchange', read);
    unsubscribe.forEach((stop) => stop());
  };
}
