// @vitest-environment jsdom
import { createStore } from 'jotai';
import { afterEach, describe, expect, test, vi } from 'vite-plus/test';
import { configSnapshotAtom } from '../../../state/configSnapshot';
import {
  explainUsageAtom,
  linkProblemAtom,
  linkProblemDetailsAtom,
  modeAtom,
} from '../../../state/modeState';
import { syncConfigWithUrl } from '../../../state/urlSync';
import { totalCostsAtom } from '../../../state/costState';
import {
  guidedAnswersAtom,
  guidedInSyncAtom,
  withPriority,
  workloadDemand,
  guidedVolumes,
} from '../../simple/guidedState';
import { MIGRATION_SAMPLES } from '../../simple/migrationSamples';
import { EXAMPLE_GROUPS, EXAMPLES, ExplainExample } from './examples';
import {
  type Scenario,
  billRangeOf,
  checkConfig,
  checkUsage,
  exampleHash,
  exampleTexts,
  explainHash,
} from './links';
import {
  chargeCheck,
  readObject,
  scaleNodeHours,
  setCharge,
  setPeriod,
  setRate,
} from './quickEdits';

const ofGroup = <G extends ExplainExample['group']>(group: G) =>
  EXAMPLES.filter(
    (example): example is Extract<ExplainExample, { group: G }> =>
      example.group === group,
  );

// Opens the link the way the page does, in a store of its own.
function open(example: Scenario) {
  window.scrollTo = vi.fn();
  window.history.replaceState(null, '', `/${exampleHash(example)}`);
  const store = createStore();
  const stop = syncConfigWithUrl(store);
  stop();
  return store;
}

afterEach(() => window.history.replaceState(null, '', '/'));

describe('the examples page', () => {
  test('opens at its own address, which stays as it is', () => {
    window.scrollTo = vi.fn();
    window.history.replaceState(null, '', '/#mode=explain-examples');
    const store = createStore();
    const stop = syncConfigWithUrl(store);
    expect(store.get(modeAtom)).toBe('explain-examples');
    expect(store.get(linkProblemAtom)).toBeNull();
    expect(window.location.hash).toBe('#mode=explain-examples');
    stop();
  });
});

describe('migration samples', () => {
  test.each([
    ['leave-requests', 3, 5, 1.5, 3, [], 30],
    ['invoice-processing', 4, 7, 4.5, 16, [48, 16], 12],
    ['online-store', 6, 17, 7.5, 25, [96], 60],
    ['factory-telemetry', 5, 17, 15, 60, [256], 0],
  ] as const)(
    '%s opens editable app requests and scales the dedicated pool',
    (id, count, normal, vcpus, memoryGib, storage, load) => {
      const sample = MIGRATION_SAMPLES.find((entry) => entry.id === id)!;
      const store = open(sample);
      const answers = store.get(guidedAnswersAtom)!;
      expect(store.get(modeAtom)).toBe('simple');
      expect(store.get(linkProblemAtom)).toBeNull();
      expect(store.get(guidedInSyncAtom)).toBe(true);
      expect(answers).toEqual(sample.answers);
      expect(answers.apps).toHaveLength(count);
      expect(answers.apps.every((app) => !!app.vcpus)).toBe(true);
      expect(workloadDemand(answers)).toMatchObject({
        normal,
        vcpus,
        memoryGib,
      });
      expect(guidedVolumes(answers)).toEqual(storage);
      expect(answers.loadPercent).toBe(load);
      const shared = store.get(totalCostsAtom).CU;
      expect(shared).toBeGreaterThan(0);
      store.set(guidedAnswersAtom, withPriority(answers, 'resilience'));
      expect(store.get(guidedInSyncAtom)).toBe(true);
      expect(store.get(configSnapshotAtom).pools).toMatchObject([
        { nodes: 3, maxNodes: 3 },
        { haZones: true, loadPercent: load },
      ]);
      expect(store.get(totalCostsAtom).CU).toBeGreaterThan(shared);
    },
  );
});

describe('the examples', () => {
  test('have unique ids and fill every group', () => {
    expect(new Set(EXAMPLES.map(({ id }) => id)).size).toBe(EXAMPLES.length);
    for (const { id } of EXAMPLE_GROUPS) {
      expect(ofGroup(id).length).toBeGreaterThan(0);
    }
  });

  test.each(EXAMPLES.map((example) => [example.id, example] as const))(
    '%s opens as it says',
    (_, example) => {
      const store = open(example);
      const refused = example.group === 'refused';
      expect(store.get(modeAtom)).toBe(
        example.group === 'edit' ? 'advanced' : 'explain',
      );
      expect({
        problem: store.get(linkProblemAtom),
        details: store.get(linkProblemDetailsAtom),
        usage: refused ? undefined : store.get(explainUsageAtom),
      }).toEqual(
        refused
          ? { problem: example.problem, details: example.details }
          : {
              problem: null,
              details: [],
              usage: 'usage' in example ? example.usage : null,
            },
      );
    },
  );
});

const bills = [...ofGroup('bill'), ...ofGroup('pair')];

describe('bills', () => {
  test.each(bills.map((e) => [e.id, e] as const))(
    '%s parses, prices above zero and compares as stated',
    (_, example) => {
      const check = checkUsage(exampleTexts(example).usage);
      if (!check?.ok) throw new Error(`refused: ${JSON.stringify(check)}`);
      expect(check.statement).toEqual(example.usage);
      expect(check.totalCU).toBeGreaterThan(0);
      expect(chargeCheck(example.usage.chargedCU, check.totalCU)).toBe(
        example.charge,
      );
    },
  );

  // A charge stated as matching is the sum to the cent, not merely within
  // the page's tolerance.
  test.each(
    bills
      .filter(({ charge }) => charge === 'matches')
      .map((e) => [e.id, e] as const),
  )('%s states the sum to the cent', (_, example) => {
    const check = checkUsage(exampleTexts(example).usage);
    if (!check?.ok) throw new Error('refused');
    expect(example.usage.chargedCU).toBeCloseTo(check.totalCU, 2);
  });
});

// The cluster's two ends over November's 720 hours, with the storage the
// bill metered: every pool at its minimum, every pool at its maximum. The
// last bill metered half the storage, so its ends are lower.
const RANGE_FIGURES: Record<
  string,
  { min: number; max: number; fraction: number }
> = {
  'pair-at-minimum': { min: 1440, max: 3168, fraction: 0 },
  'pair-near-maximum': { min: 1440, max: 3168, fraction: 0.889 },
  'pair-below-minimum': { min: 1411.2, max: 3139.2, fraction: 0 },
};

describe('bills with configuration', () => {
  test.each(ofGroup('pair').map((e) => [e.id, e] as const))(
    '%s falls where it says against its configuration',
    (_, example) => {
      const usage = checkUsage(exampleTexts(example).usage);
      const config = checkConfig(exampleTexts(example).config);
      if (!usage?.ok || !config?.ok) throw new Error('refused');
      expect(config.adjusted).toEqual([]);
      // The configuration's range over the bill's period: the page's own
      // calculation.
      const range = billRangeOf(example.usage, config.snapshot);
      expect(range.billedCU).toBeCloseTo(usage.totalCU, 6);
      const where =
        range.position === 'at-minimum'
          ? 'at-minimum'
          : range.position === 'below'
            ? 'below-minimum'
            : range.position === 'within' && range.billedCU > 0.9 * range.maxCU
              ? 'near-maximum'
              : 'elsewhere';
      expect(where).toBe(example.range);
      const expected = RANGE_FIGURES[example.id];
      expect(range.minCU).toBeCloseTo(expected.min, 6);
      expect(range.maxCU).toBeCloseTo(expected.max, 6);
      expect(range.fraction).toBeCloseTo(expected.fraction, 3);
      // The rate of the bill is the one in the configuration.
      expect(example.usage.rate).toBe(example.config.conversionRate);
    },
  );
});

describe('estimates', () => {
  test.each(ofGroup('estimate').map((e) => [e.id, e] as const))(
    '%s is read as it is written and prices above zero',
    (_, example) => {
      const check = checkConfig(exampleTexts(example).config);
      if (!check?.ok) throw new Error(`refused: ${JSON.stringify(check)}`);
      // An older version is upgraded on reading, so the builder lists what
      // changed; a current one is read exactly as written.
      expect(check.adjusted.length > 0).toBe(example.sends !== undefined);
      expect(check.snapshot).toEqual(example.config);
      expect(check.totalCU).toBeGreaterThan(0);
      expect(open(example).get(configSnapshotAtom)).toEqual(example.config);
    },
  );
});

describe('estimates to edit', () => {
  test.each(ofGroup('edit').map((e) => [e.id, e] as const))(
    '%s opens in Advanced as it is written',
    (_, example) => {
      // Advanced is the default mode, so its link names only the config.
      expect(exampleHash(example)).toMatch(/^#config=/);
      const check = checkConfig(exampleTexts(example).config);
      if (!check?.ok) throw new Error(`refused: ${JSON.stringify(check)}`);
      expect(check.adjusted).toEqual([]);
      const store = open(example);
      expect(store.get(modeAtom)).toBe('advanced');
      expect(store.get(linkProblemAtom)).toBeNull();
      expect(store.get(configSnapshotAtom)).toEqual(example.config);
    },
  );
});

describe('refused links', () => {
  test.each(ofGroup('refused').map((e) => [e.id, e] as const))(
    '%s is refused by the parser the builder uses, for the stated reason',
    (_, example) => {
      const texts = exampleTexts(example);
      const usage = checkUsage(texts.usage);
      const config = checkConfig(texts.config);
      // Explain reads the statement when there is one, else the configuration.
      const refusal = usage ?? config;
      expect(
        refusal === null
          ? { problem: 'missing', details: [] }
          : refusal.ok
            ? { problem: null, details: [] }
            : {
                problem: 'problem' in refusal ? refusal.problem : 'invalid',
                details: refusal.details,
              },
      ).toEqual({ problem: example.problem, details: example.details });
    },
  );
});

describe('the link builder', () => {
  const bill = EXAMPLES.find(({ id }) => id === 'bill-matches')!;
  const usage = () => readObject(exampleTexts(bill).usage)!;

  test('leaves out an empty payload and keeps both when given', () => {
    expect(explainHash({ usage: '', config: '' })).toBe('#mode=explain');
    expect(explainHash({ usage: '{"v":1}', config: '{}' })).toMatch(
      /^#mode=explain&usage=[\w-]+&config=[\w-]+$/,
    );
  });

  test('sends text that is not JSON as it is, for the page to refuse', () => {
    const check = checkUsage('{"v":1,');
    expect(check).toMatchObject({ ok: false, problem: 'invalid' });
  });

  test('names what the page changes in a configuration', () => {
    const sanitized = checkConfig('{"pools":[{"nodes":1}]}');
    if (!sanitized?.ok) throw new Error('refused');
    expect(sanitized.adjusted).toContain('pools[0].nodes: 1 → 3');
  });

  test('says when a configuration would break the page', () => {
    const check = checkConfig('{"pools":[null]}');
    expect(check?.ok).toBe(false);
  });

  test('rejects a node disk request outside the provisioning range', () => {
    expect(checkConfig('{"pools":[{"extraVolumeGib":101}]}')).toMatchObject({
      ok: false,
      details: [expect.stringContaining('0 to 100 GiB')],
    });
  });

  test('sets, raises and removes the charged total', () => {
    const total = checkUsage(JSON.stringify(usage()));
    if (!total?.ok) throw new Error('refused');
    const raised = setCharge(usage(), 'differs')!;
    expect(raised.chargedCU).toBeCloseTo(total.totalCU * 1.03, 2);
    expect(chargeCheck(raised.chargedCU as number, total.totalCU)).toBe(
      'differs',
    );
    expect(setCharge(raised, 'matches')!.chargedCU).toBeCloseTo(
      total.totalCU,
      2,
    );
    expect(setCharge(raised, 'none')).not.toHaveProperty('chargedCU');
    expect(setCharge({ v: 1 }, 'matches')).toBeNull();
  });

  test('scales node-hours, and sets the rate and the period', () => {
    const scaled = scaleNodeHours(usage(), 1.5);
    expect((scaled.nodes as { hours: number }[]).map((n) => n.hours)).toEqual([
      3348, 465, 1116,
    ]);
    expect(setRate(usage(), 0.7).rate).toBe(0.7);
    expect(setPeriod(usage(), '2026-11-01', '2026-11-30').period).toEqual({
      start: '2026-11-01',
      end: '2026-11-30',
    });
  });
});
