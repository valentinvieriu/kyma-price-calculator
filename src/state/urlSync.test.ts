// @vitest-environment jsdom
import { createStore } from 'jotai';
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  test,
  vi,
} from 'vite-plus/test';
import { encodeJson } from '../utils/base64url';
import {
  encodeAnswers,
  guidedAnswersAtom,
  guidedSnapshot,
  guidedViewAtom,
  startingAnswers,
} from '../modes/simple/guidedState';
import { UsageStatementV1 } from '../modes/explain/usageStatement';
import {
  configSnapshotAtom,
  DEFAULT_SNAPSHOT,
  encodeSnapshot,
} from './configSnapshot';
import {
  explainUsageAtom,
  linkProblemAtom,
  linkProblemDetailsAtom,
  modeAtom,
} from './modeState';
import { syncConfigWithUrl } from './urlSync';

// A bill as the billing service would link it.
const bill: UsageStatementV1 = {
  v: 1,
  runtime: { name: 'prod-eu10', region: 'eu10', subaccount: 'finance' },
  period: { start: '2026-10-01', end: '2026-10-31' },
  rate: 0.95,
  nodes: [
    {
      machineType: 'General Purpose',
      vmSize: '4 CPU - 16GiB RAM',
      hours: 2232,
      pool: 'Base pool',
    },
  ],
  storage: { standard: 2232, snapshot: 1488 },
  chargedCU: 1651.68,
};

const customSnapshot = {
  ...DEFAULT_SNAPSHOT,
  pools: [{ ...DEFAULT_SNAPSHOT.pools[0], nodes: 7 }],
};

// Opens the page with this hash, as a link would.
function open(hash: string) {
  window.history.replaceState(null, '', `/${hash}`);
  const store = createStore();
  const stop = syncConfigWithUrl(store);
  return { store, stop };
}

let stop: (() => void) | null = null;
const visit = (hash: string) => {
  const opened = open(hash);
  stop = opened.stop;
  return opened.store;
};

beforeEach(() => {
  window.scrollTo = vi.fn();
});

afterEach(() => {
  stop?.();
  stop = null;
  window.history.replaceState(null, '', '/');
});

describe('opening a link', () => {
  test('a bare address opens the guided questions', () => {
    const store = visit('');
    expect(store.get(modeAtom)).toBe('simple');
    expect(store.get(guidedAnswersAtom)).toBeNull();
    expect(store.get(linkProblemAtom)).toBeNull();
  });

  test('a configuration opens the full calculator with it', () => {
    const store = visit(`#config=${encodeSnapshot(customSnapshot)}`);
    expect(store.get(modeAtom)).toBe('advanced');
    expect(store.get(configSnapshotAtom)).toEqual(customSnapshot);
    expect(store.get(linkProblemAtom)).toBeNull();
  });

  test('answers open the estimate they produce', () => {
    const answers = startingAnswers('cloud-foundry');
    const store = visit(`#mode=simple&guide=${encodeAnswers(answers)}`);
    expect(store.get(modeAtom)).toBe('simple');
    expect(store.get(guidedAnswersAtom)).toEqual(answers);
    expect(store.get(configSnapshotAtom)).toEqual(guidedSnapshot(answers));
    expect(store.get(guidedViewAtom)).toBe('form');
  });

  test('the result view is shown when the link asks for it', () => {
    const guide = encodeAnswers(startingAnswers('new'));
    expect(
      visit(`#mode=simple&view=result&guide=${guide}`).get(guidedViewAtom),
    ).toBe('result');
  });

  test('the result view needs answers to show', () => {
    expect(visit('#mode=simple&view=result').get(guidedViewAtom)).toBe('form');
  });

  test('a bill opens its explanation', () => {
    const store = visit(`#mode=explain&usage=${encodeJson(bill)}`);
    expect(store.get(modeAtom)).toBe('explain');
    expect(store.get(explainUsageAtom)).toEqual(bill);
    expect(store.get(linkProblemAtom)).toBeNull();
  });

  test('a bill that cannot be read is said to be invalid', () => {
    const store = visit('#mode=explain&usage=garbage');
    expect(store.get(modeAtom)).toBe('explain');
    expect(store.get(explainUsageAtom)).toBeNull();
    expect(store.get(linkProblemAtom)).toBe('invalid');
  });

  test('an explanation with nothing to explain is said to be missing', () => {
    const store = visit('#mode=explain');
    expect(store.get(linkProblemAtom)).toBe('missing');
  });

  test('a configuration that cannot be read opens the calculator, says so, and is dropped from the address', () => {
    const store = visit('#config=garbage');
    expect(store.get(modeAtom)).toBe('advanced');
    expect(store.get(linkProblemAtom)).toBe('invalid');
    expect(store.get(linkProblemDetailsAtom)).toHaveLength(1);
    expect(store.get(configSnapshotAtom)).toEqual(DEFAULT_SNAPSHOT);
    expect(window.location.hash).not.toContain('garbage');
  });
});

describe('the link follows the page', () => {
  test('entering the result adds the view to the link', () => {
    const answers = startingAnswers('new');
    const store = visit(`#mode=simple&guide=${encodeAnswers(answers)}`);
    store.set(guidedViewAtom, 'result');
    expect(window.location.hash).toContain('view=result');
    store.set(guidedViewAtom, 'form');
    expect(window.location.hash).not.toContain('view=');
  });
});
