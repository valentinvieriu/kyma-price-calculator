import { describe, expect, test } from 'vite-plus/test';
import { CostLine } from '../../state/breakdown/costLines';
import { createMachineSetup } from '../../state/nodes/machineSetupState';
import {
  calculationRows,
  chargeGroups,
  headlineFigures,
  mismatchText,
  statementStatus,
  statementView,
  unitPrices,
} from './explainView';
import { Statement, usageToStatement } from './statement';
import { UsageStatementV1 } from './usageStatement';

const line = (text: string, cu: number, scaleOut = false): CostLine => ({
  text,
  description: `${text} description`,
  formula: `${text} formula`,
  cu,
  color: '#000',
  scaleOut,
});

const estimate = (rate = 1): Statement => ({
  source: 'estimate',
  meta: [],
  hours: 720,
  rate,
  totalCU: 100,
  groups: [
    {
      id: 'nodes-cost',
      header: 'Worker Node Pools',
      color: '#111',
      lines: [line('Base', 60), line('Scaled', 15, true)],
    },
    {
      id: 'storage-cost',
      header: 'Storage',
      color: '#222',
      lines: [line('Volumes', 25)],
    },
    {
      id: 'additional-cost',
      header: 'Additional Services',
      color: '#333',
      lines: [],
    },
  ],
});

const bill: UsageStatementV1 = {
  v: 1,
  runtime: { name: 'prod-eu10' },
  period: { start: '2026-10-01', end: '2026-10-31' },
  rate: 0.95,
  nodes: [
    {
      machineType: 'General Purpose',
      vmSize: '4 CPU - 16GiB RAM',
      hours: 744,
      pool: 'Base Pool',
    },
  ],
  chargedCU: 1000,
};

describe('headlineFigures', () => {
  test('names what the biggest group pays for', () => {
    const headline = headlineFigures(estimate());
    expect(headline?.paysFor).toBe('the nodes your cluster runs');
    expect(headline?.share).toMatch(/75/);
    expect(headline?.discount).toBeNull();
  });

  test('adds the scale-out amount and the discount when there are some', () => {
    const headline = headlineFigures(estimate(0.5));
    expect(headline?.scaleOut).toMatch(/7,50/);
    expect(headline?.discount?.saving).toMatch(/50,00/);
  });

  test('has no scale-out without autoscaled lines', () => {
    const plain = estimate();
    plain.groups[0].lines = [line('Base', 60)];
    expect(headlineFigures(plain)?.scaleOut).toBeNull();
  });

  test('says nothing when nothing is charged', () => {
    expect(headlineFigures({ ...estimate(), totalCU: 0 })).toBeNull();
  });
});

describe('calculationRows', () => {
  test('a bill starts from the metered usage', () => {
    const { rows } = calculationRows(usageToStatement(bill));
    expect(rows.map(({ label }) => label)).toEqual([
      'Metered Usage',
      'Conversion Rate',
      'Amount Billed',
    ]);
    expect(rows.at(-1)?.result).toBe(true);
  });

  test('an estimate multiplies the hourly usage by the hours', () => {
    const { rows } = calculationRows(estimate());
    expect(rows).toHaveLength(5);
    expect(rows[0].value).toBe('0,138889 CU/h');
    expect(rows[1]).toMatchObject({ operator: '×', value: '720 h' });
    expect(rows.at(-1)?.result).toBe(true);
  });
});

describe('chargeGroups', () => {
  test('lists used groups largest first and names the unused ones', () => {
    const { used, unused } = chargeGroups(estimate());
    expect(used.map(({ id }) => id)).toEqual(['nodes-cost', 'storage-cost']);
    expect(unused).toEqual(['additional services']);
    expect(used[0].heading).toMatch(
      /^Worker Node Pools · .* · 75 % of the total$/,
    );
    expect(used[0].lines[0]).toMatchObject({
      key: 'nodes-cost-Base',
      barWidth: 60,
    });
  });

  test('a statement without usage has no shares', () => {
    const empty = { ...estimate(), totalCU: 0 };
    expect(chargeGroups(empty).used[0].lines[0].barWidth).toBe(0);
  });
});

describe('statementStatus and mismatchText', () => {
  test('an estimate is not an invoice', () => {
    expect(statementStatus(estimate())).toEqual({
      state: 'Information',
      text: 'Estimate, not an invoice',
    });
  });

  test('a bill without a charge is priced with calculator rates', () => {
    const { chargedCU: _, ...unchecked } = bill;
    expect(statementStatus(usageToStatement(unchecked)).text).toBe(
      'Priced with calculator rates',
    );
  });

  test('a bill matches or differs from the charge', () => {
    const statement = usageToStatement(bill);
    const matching = {
      ...statement,
      check: { chargedCU: statement.totalCU, difference: 0 },
    };
    expect(statementStatus(matching).state).toBe('Positive');
    const differing = {
      ...statement,
      check: { chargedCU: 1000, difference: statement.totalCU - 1000 },
    };
    expect(statementStatus(differing).state).toBe('Critical');
    expect(mismatchText(differing.check)).toMatch(
      /^The billing service charged .*; the prices in this calculator add up to .*\. The explanation below uses the calculator's prices\.$/,
    );
  });
});

describe('unitPrices', () => {
  test('one price per pool, then a storage block and the whole cluster', () => {
    const prices = unitPrices(
      [createMachineSetup('base', 3), createMachineSetup('additional', 1)],
      730,
      1,
      730,
    );
    expect(prices.map(({ what }) => what)).toEqual([
      'One more node in Base Pool',
      expect.stringMatching(/^One more node in /),
      expect.stringMatching(/GiB more on persistent volumes$/),
      'One hour of the whole cluster',
    ]);
    expect(prices[0].detail).toMatch(/vCPU · \d+ GiB RAM$/);
  });
});

describe('statementView', () => {
  const range = { min: 80, max: 120 };

  test('an estimate follows the billing period and can show its range', () => {
    const view = statementView(estimate(), true, range);
    expect(view).toMatchObject({
      billed: false,
      title: 'Cost Explanation',
      perPeriod: ' per month',
      mismatch: false,
      lineCount: 3,
      hasScaleOut: true,
      hasHeader: false,
    });
    expect(view.rangeText).toMatch(/^ · .+ – .+ with autoscaling$/);
    expect(statementView(estimate(), false, range).rangeText).toBe('');
  });

  test('a bill is named after its runtime and keeps its own period', () => {
    const statement = usageToStatement(bill);
    const view = statementView(statement, true, range);
    expect(view.billed).toBe(true);
    expect(view.title).toBe('Cost Statement · prod-eu10');
    expect(view.perPeriod).toBe(` · ${statement.period}`);
    expect(view.rangeText).toBe('');
    expect(view.hasHeader).toBe(true);
  });
});
