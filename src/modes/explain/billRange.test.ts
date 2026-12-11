import { describe, expect, test } from 'vite-plus/test';
import { formatNumber } from '../../utils/format';
import { DEFAULT_SNAPSHOT } from '../../state/configSnapshot';
import { billPools, billRange, billRangeView } from './billRange';
import { usageToStatement } from './statement';
import { UsageStatementV1 } from './usageStatement';

// A General Purpose 4 vCPU node costs 4 x 0.12 = 0.48 CU per hour; a block
// of storage 0.02 CU per hour. October has 744 hours.
const NODE = 0.48;
const HOURS = 744;

const pool = (nodes: number, maxNodes: number, autoscaling = true) => ({
  ...DEFAULT_SNAPSHOT.pools[0],
  vmSize: '4 CPU - 16GiB RAM',
  autoscaling,
  nodes,
  maxNodes,
});

const bill = (nodeHours: number, storage = 0): UsageStatementV1 => ({
  v: 1,
  period: { start: '2026-10-01', end: '2026-10-31' },
  rate: 0.5,
  nodes: [
    {
      machineType: 'General Purpose',
      vmSize: '4 CPU - 16GiB RAM',
      hours: nodeHours,
    },
  ],
  ...(storage > 0 && { storage: { standard: storage } }),
});

const range = (usage: UsageStatementV1, pools: ReturnType<typeof pool>[]) =>
  billRange(usageToStatement(usage), billPools({ pools }));

describe('billPools', () => {
  test('keeps the maximum only for a pool that autoscales', () => {
    expect(
      billPools({ pools: [pool(2, 5), pool(3, 6, false)] }).map(
        ({ minNodes, maxNodes }) => [minNodes, maxNodes],
      ),
    ).toEqual([
      [2, 5],
      [3, 3],
    ]);
  });

  test('prices a node as the calculator does', () => {
    expect(billPools({ pools: [pool(1, 1)] })[0].nodeRate).toBeCloseTo(NODE);
  });
});

describe('billRange', () => {
  test('prices both ends from the period, with the metered storage at both', () => {
    // 2 to 5 nodes all month, and 100 block-hours of storage (2 CU).
    const r = range(bill(2 * HOURS, 100), [pool(2, 5)]);
    expect(r.periodHours).toBe(HOURS);
    expect(r.minCU).toBeCloseTo(2 * NODE * HOURS + 2);
    expect(r.maxCU).toBeCloseTo(5 * NODE * HOURS + 2);
    expect(r.position).toBe('at-minimum');
    expect(r.averageNodes).toBeCloseTo(2);
    expect([r.minNodes, r.maxNodes]).toEqual([2, 5]);
  });

  test('sums the pools', () => {
    const r = range(bill(3 * HOURS), [pool(1, 2), pool(2, 4)]);
    expect(r.minCU).toBeCloseTo(3 * NODE * HOURS);
    expect(r.maxCU).toBeCloseTo(6 * NODE * HOURS);
    expect([r.minNodes, r.maxNodes]).toEqual([3, 6]);
    expect(r.position).toBe('at-minimum');
  });

  test('places a bill between the ends', () => {
    // 2 nodes plus 1.5 on average: a third of the way from 2 to 6... of 2..5.
    const r = range(bill(3.5 * HOURS), [pool(2, 5)]);
    expect(r.position).toBe('within');
    expect(r.fraction).toBeCloseTo(0.5);
    expect(r.averageNodes).toBeCloseTo(3.5);
  });

  test('a bill at the maximum is within, a hair above it too', () => {
    expect(range(bill(5 * HOURS), [pool(2, 5)]).position).toBe('within');
    expect(range(bill(5.01 * HOURS), [pool(2, 5)]).position).toBe('within');
    expect(range(bill(5.1 * HOURS), [pool(2, 5)]).position).toBe('above');
  });

  test('below the minimum, with a small tolerance around it', () => {
    expect(range(bill(1 * HOURS), [pool(2, 5)])).toMatchObject({
      position: 'below',
      fraction: 0,
    });
    expect(range(bill(1.999 * HOURS), [pool(2, 5)]).position).toBe(
      'at-minimum',
    );
  });

  test('a cluster that cannot scale has one end', () => {
    const r = range(bill(2 * HOURS), [pool(2, 6, false)]);
    expect(r.fixed).toBe(true);
    expect(r.minCU).toBeCloseTo(r.maxCU);
    expect(r.fraction).toBe(0);
  });
});

describe('billRangeView', () => {
  const view = (nodeHours: number, pools = [pool(2, 5)]) => {
    const r = range(bill(nodeHours), pools);
    return billRangeView(r, 0.5);
  };

  test('shows the three figures in currency at the bill rate', () => {
    const { figures } = view(3.5 * HOURS);
    expect(figures.map(({ key }) => key)).toEqual(['min', 'billed', 'max']);
    expect(figures.map(({ label }) => label)).toEqual([
      'Minimum',
      'Billed',
      'Maximum',
    ]);
    expect(figures[2].detail).toBe(`${formatNumber(2.5, 1)}× minimum`);
  });

  test('says where the bill landed', () => {
    expect(view(3.5 * HOURS).sentence).toMatch(
      /^This period ran 3.5 nodes on average; the pools can run between 2 and 5\. The bill landed 50 % of the way from the minimum to the maximum\.$/,
    );
    expect(view(2 * HOURS).sentence).toMatch(/The bill is at the minimum\.$/);
  });

  test('puts the marker at an end when the bill is outside the range', () => {
    expect(view(HOURS)).toMatchObject({ markerPosition: 0 });
    expect(view(HOURS).sentence).toMatch(
      /^.*The bill is below the minimum: the cluster did not run the whole period, or its limits changed during it\.$/,
    );
    expect(view(9 * HOURS)).toMatchObject({ markerPosition: 1 });
    expect(view(9 * HOURS).sentence).toMatch(
      /The bill is above the maximum: the cluster's limits changed during the period\.$/,
    );
  });

  test('a fixed-size cluster has no track to speak of', () => {
    const fixed = view(2 * HOURS, [pool(2, 6, false)]);
    expect(fixed.fixed).toBe(true);
    expect(fixed.sentence).toBe(
      'This cluster has a fixed size, so the period costs the same whatever the load.',
    );
  });

  test('the marker follows the bill within the range', () => {
    const v = view(3.5 * HOURS);
    expect(v.minWidth).toBeCloseTo(2 / 5);
    expect(v.markerPosition).toBeCloseTo(3.5 / 5);
    expect(v.scaleOutWidth).toBeCloseTo(1.5 / 5);
  });
});
