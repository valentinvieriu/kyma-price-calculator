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
  startingAnswers,
} from '../modes/simple/guidedState';
import { UsageStatementV1 } from '../modes/explain/usageStatement';
import {
  configSnapshotAtom,
  DEFAULT_SNAPSHOT,
  encodeSnapshot,
} from './configSnapshot';
import {
  CONFIG_UNREADABLE,
  explainBillHasConfigAtom,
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
  pools: [{ ...DEFAULT_SNAPSHOT.pools[0], nodes: 7, maxNodes: 7 }],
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
  test('a bare address opens Home without an estimate', () => {
    const store = visit('');
    expect(store.get(modeAtom)).toBe('home');
    expect(store.get(guidedAnswersAtom)).toBeNull();
    expect(store.get(linkProblemAtom)).toBeNull();
  });

  test('a configuration opens the full calculator with it', () => {
    const store = visit(`#config=${encodeSnapshot(customSnapshot)}`);
    expect(store.get(modeAtom)).toBe('advanced');
    expect(store.get(configSnapshotAtom)).toEqual(customSnapshot);
    expect(store.get(linkProblemAtom)).toBeNull();
  });

  test('a direct Guided start has applications and no extra selection', () => {
    const store = visit('#mode=simple');
    expect(store.get(guidedAnswersAtom)).toEqual(startingAnswers());
    expect(store.get(configSnapshotAtom)).toEqual(
      guidedSnapshot(startingAnswers()),
    );
  });

  test('a Guided link with only a configuration preserves it until the visitor starts', () => {
    const store = visit(
      `#mode=simple&config=${encodeSnapshot(customSnapshot)}`,
    );
    expect(store.get(configSnapshotAtom)).toEqual(customSnapshot);
    expect(store.get(guidedAnswersAtom)).toBeNull();
  });

  test('an invalid storage request leaves an explicit reason and no replacement apps', () => {
    const guide = encodeJson({ v: 2, apps: [{ volumeGib: -2 }] });
    const store = visit(`#mode=simple&guide=${guide}`);
    expect(store.get(linkProblemAtom)).toBe('invalid');
    expect(store.get(linkProblemDetailsAtom)).toEqual([
      expect.stringContaining('Storage for application 1'),
    ]);
    expect(store.get(guidedAnswersAtom)).toBeNull();
  });

  test('an unversioned total still opens with the original storage and module assumptions', () => {
    const guide = encodeJson({
      origin: 'cloud-foundry',
      sizing: 'total',
      memoryGib: 21,
      dataGib: 77,
    });
    const store = visit(`#mode=simple&guide=${guide}`);
    expect(store.get(guidedAnswersAtom)).toMatchObject({
      sizing: 'total',
      memoryGib: 21,
      apps: [],
      modules: 'default',
    });
    expect(store.get(configSnapshotAtom).storage.volumes).toEqual([77]);
  });

  test('answers open the estimate they produce', () => {
    const answers = startingAnswers('cloud-foundry');
    const store = visit(`#mode=simple&guide=${encodeAnswers(answers)}`);
    expect(store.get(modeAtom)).toBe('simple');
    expect(store.get(guidedAnswersAtom)).toEqual(answers);
    expect(store.get(configSnapshotAtom)).toEqual(guidedSnapshot(answers));
  });

  test('a legacy result link retains answers and a separately edited configuration', () => {
    const answers = startingAnswers('new');
    const store = visit(
      `#mode=simple&view=result&guide=${encodeAnswers(answers)}&config=${encodeSnapshot(customSnapshot)}`,
    );
    expect(store.get(guidedAnswersAtom)).toEqual(answers);
    expect(store.get(configSnapshotAtom)).toEqual(customSnapshot);
    expect(store.get(modeAtom)).toBe('simple');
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

  test('a bill with a configuration loads both, and the address keeps both', () => {
    const usage = encodeJson(bill);
    const config = encodeSnapshot(customSnapshot);
    // The configuration first: the address is rewritten, not dropped.
    const store = visit(`#mode=explain&config=${config}&usage=${usage}`);
    expect(store.get(explainUsageAtom)).toEqual(bill);
    expect(store.get(explainBillHasConfigAtom)).toBe(true);
    expect(store.get(configSnapshotAtom)).toEqual(customSnapshot);
    expect(store.get(linkProblemAtom)).toBeNull();

    // Anything that makes the page sync again must not lose a parameter.
    store.set(configSnapshotAtom, store.get(configSnapshotAtom));
    expect(window.location.hash).toBe(
      `#mode=explain&usage=${usage}&config=${config}`,
    );
  });

  test('a bill without a configuration has none, and gets none in its address', () => {
    const usage = encodeJson(bill);
    const store = visit(`#mode=explain&usage=${usage}`);
    expect(store.get(explainBillHasConfigAtom)).toBe(false);
    store.set(configSnapshotAtom, store.get(configSnapshotAtom));
    expect(window.location.hash).toBe(`#mode=explain&usage=${usage}`);
  });

  test('a bill whose configuration cannot be read is refused, and keeps its address', () => {
    const hash = `#mode=explain&usage=${encodeJson(bill)}&config=garbage`;
    const store = visit(hash);
    expect(store.get(linkProblemAtom)).toBe('invalid');
    expect(store.get(linkProblemDetailsAtom)).toEqual([CONFIG_UNREADABLE]);
    expect(store.get(explainUsageAtom)).toBeNull();
    expect(window.location.hash).toBe(hash);
  });

  test('an explanation with nothing to explain is said to be missing', () => {
    const store = visit('#mode=explain');
    expect(store.get(linkProblemAtom)).toBe('missing');
  });

  test.each(['advanced', 'explain'])(
    '%s refuses oversized extra disk instead of pricing a smaller cluster',
    (mode) => {
      const pool = customSnapshot.pools[0];
      const config = encodeSnapshot({
        ...customSnapshot,
        pools: [pool, { ...pool, extraVolumeGib: 101 }],
      });
      const store = visit(`#mode=${mode}&config=${config}`);
      expect(store.get(linkProblemAtom)).toBe('invalid');
      expect(store.get(linkProblemDetailsAtom)).toEqual([
        expect.stringMatching(/Extra disk per node.*0 to 100 GiB/),
      ]);
      expect(store.get(configSnapshotAtom)).toEqual(DEFAULT_SNAPSHOT);
    },
  );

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
  test('editing an old result produces a normal Guided link', () => {
    const answers = startingAnswers('new');
    const store = visit(
      `#mode=simple&view=result&guide=${encodeAnswers(answers)}`,
    );
    const changed = { ...answers, dataGib: 250 };
    store.set(guidedAnswersAtom, changed);
    expect(window.location.hash).not.toContain('view=');
    expect(window.location.hash).toContain(`guide=${encodeAnswers(changed)}`);
  });
});
