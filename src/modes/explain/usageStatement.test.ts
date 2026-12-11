import { afterEach, describe, expect, test } from 'vite-plus/test';
import { encodeJson } from '../../utils/base64url';
import { setLocale } from '../../utils/format';
import { checkDiffers, formatPeriod, usageToStatement } from './statement';
import { parseUsage, UsageStatementV1 } from './usageStatement';

const october = { start: '2026-10-01', end: '2026-10-31' };

const bill: UsageStatementV1 = {
  v: 1,
  runtime: { name: 'prod-eu10', region: 'eu10', subaccount: 'finance' },
  period: october,
  rate: 0.95,
  nodes: [
    {
      machineType: 'General Purpose',
      vmSize: '4 CPU - 16GiB RAM',
      hours: 2232,
      pool: 'Base Pool',
    },
    {
      machineType: 'General Purpose',
      vmSize: '4 CPU - 16GiB RAM',
      hours: 310,
      pool: 'Base Pool, Autoscaled',
    },
    {
      machineType: 'Memory Intensive',
      vmSize: '4 CPU - 32GiB RAM',
      hours: 744,
      pool: 'hana-sidecar',
    },
  ],
  storage: { standard: 2232, snapshot: 1488 },
  chargedCU: 1651.68,
};

const reject = (value: unknown) => {
  const result = parseUsage(encodeJson(value));
  if (result.ok) throw new Error('expected the statement to be refused');
  return result;
};

describe('parseUsage', () => {
  test('round-trips a statement through the link encoding', () => {
    const result = parseUsage(encodeJson(bill));
    expect(result).toEqual({ ok: true, statement: bill });
  });

  test('ignores keys it does not know', () => {
    const result = parseUsage(encodeJson({ ...bill, extra: 1 }));
    expect(result).toEqual({ ok: true, statement: bill });
  });

  test('refuses what cannot be decoded', () => {
    expect(parseUsage('%%%')).toMatchObject({ ok: false, problem: 'invalid' });
  });

  test('says a newer version is unsupported', () => {
    expect(reject({ ...bill, v: 2 }).problem).toBe('unsupported');
    expect(reject({ ...bill, v: undefined }).problem).toBe('invalid');
  });

  test('refuses a period that is missing, unreal or backwards', () => {
    expect(reject({ ...bill, period: undefined }).details).toHaveLength(1);
    expect(
      reject({ ...bill, period: { start: '2026-02-30', end: '2026-03-01' } }),
    ).toMatchObject({ problem: 'invalid' });
    expect(
      reject({ ...bill, period: { start: '2026-10-31', end: '2026-10-01' } })
        .details[0],
    ).toMatch(/ends before/);
  });

  test('names unknown machine types, sizes and Redis tiers', () => {
    expect(
      reject({
        ...bill,
        nodes: [{ machineType: 'General Purpose', vmSize: '3 CPU', hours: 1 }],
      }).details,
    ).toEqual(['Unknown VM size "3 CPU" for General Purpose.']);
    expect(
      reject({
        ...bill,
        nodes: [{ machineType: 'Tiny', vmSize: '1 CPU', hours: 1 }],
      }).details,
    ).toEqual(['Unknown machine type "Tiny".']);
    expect(
      reject({ ...bill, redis: [{ tier: 'Standard99', hours: 1 }] }).details,
    ).toEqual(['Unknown Redis tier "Standard99".']);
  });

  test('refuses negative and non-numeric quantities instead of correcting them', () => {
    const node = {
      machineType: 'General Purpose',
      vmSize: '4 CPU - 16GiB RAM',
    };
    expect(
      reject({ ...bill, nodes: [{ ...node, hours: -1 }] }).details,
    ).toHaveLength(1);
    expect(
      reject({ ...bill, nodes: [{ ...node, hours: '5' }] }).details,
    ).toHaveLength(1);
    expect(reject({ ...bill, storage: { nfs: -3 } }).details).toHaveLength(1);
    expect(reject({ ...bill, chargedCU: -1 }).details).toHaveLength(1);
    expect(reject({ ...bill, nodes: 'many' }).details).toHaveLength(1);
  });

  test('refuses a rate out of range', () => {
    for (const rate of [0, -1, 10.5, '1']) {
      expect(reject({ ...bill, rate }).details[0]).toMatch(/rate/);
    }
    expect(parseUsage(encodeJson({ ...bill, rate: 10 })).ok).toBe(true);
  });

  test('reports every problem at once', () => {
    expect(
      reject({ ...bill, rate: 0, period: undefined }).details,
    ).toHaveLength(2);
  });
});

describe('usageToStatement', () => {
  test('prices the metered quantities with the calculator rates', () => {
    const statement = usageToStatement(bill);
    const [nodes, storage, services] = statement.groups;
    // 4 compute units × 0.12 CU = 0.48 CU per node-hour
    expect(nodes.lines.map(({ cu }) => cu)).toEqual([
      expect.closeTo(1071.36, 6),
      expect.closeTo(148.8, 6),
      expect.closeTo(357.12, 6),
    ]);
    expect(storage.lines.map(({ text, cu }) => [text, cu])).toEqual([
      ['Persistent volumes', expect.closeTo(44.64, 6)],
      ['Volume snapshots', expect.closeTo(29.76, 6)],
    ]);
    expect(services.lines).toEqual([]);
    expect(statement.totalCU).toBeCloseTo(1651.68, 6);
    expect(statement.rate).toBe(0.95);
    expect(statement.hours).toBe(744);
    expect(statement.title).toBe('prod-eu10');
  });

  test('prices NFS at its multiplier and Redis by block-hours', () => {
    const statement = usageToStatement({
      ...bill,
      nodes: [],
      storage: { nfs: 100 },
      redis: [{ tier: 'Standard1', hours: 744 }],
    });
    // 100 × 3 × 0.02, and 744 × (182 ÷ 32) × 0.02
    expect(statement.groups[1].lines[0].cu).toBeCloseTo(6);
    expect(statement.groups[2].lines[0].cu).toBeCloseTo(84.63, 2);
  });

  test('uses the default rate and leaves out unused lines', () => {
    const statement = usageToStatement({
      ...bill,
      rate: undefined,
      storage: {},
    });
    expect(statement.rate).toBe(1);
    expect(statement.groups[1].lines).toEqual([]);
  });

  test('compares with the charged total', () => {
    const matching = usageToStatement(bill);
    expect(matching.check?.difference).toBeCloseTo(0);
    expect(checkDiffers(matching.check!)).toBe(false);

    const off = usageToStatement({ ...bill, chargedCU: 1700 });
    expect(off.check?.difference).toBeCloseTo(-48.32, 2);
    expect(checkDiffers(off.check!)).toBe(true);

    expect(
      usageToStatement({ ...bill, chargedCU: undefined }).check,
    ).toBeUndefined();
  });
});

describe('formatPeriod', () => {
  // Intl separates a range with thin spaces; compare them as plain ones.
  const period = (start: string, end: string) =>
    formatPeriod({ start, end }).replaceAll(/\s/g, ' ');

  afterEach(() => setLocale('de-DE'));

  test('writes the period the way it is said', () => {
    setLocale('en-GB');
    expect(period('2026-10-01', '2026-10-31')).toBe('1 – 31 October 2026');
    expect(period('2026-09-28', '2026-10-03')).toBe(
      '28 September – 3 October 2026',
    );
    expect(period('2026-12-20', '2027-01-02')).toBe(
      '20 December 2026 – 2 January 2027',
    );
    expect(period('2026-10-05', '2026-10-05')).toBe('5 October 2026');
  });

  test('follows the locale', () => {
    setLocale('en-US');
    expect(period('2026-10-01', '2026-10-31')).toBe('October 1 – 31, 2026');
  });
});
