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
    expect(headline?.scaleOut).toBe('8 EUR');
    expect(headline?.discount).toEqual({ rate: '0,50 EUR', saving: '50 EUR' });
    expect(headlineFigures(estimate(0.5), 'full')?.scaleOut).toBe('7,50 EUR');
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
    const { totalCU } = usageToStatement(bill);
    const { rows } = calculationRows(
      usageToStatement({ ...bill, chargedCU: totalCU }),
    );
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
      /^Worker Node Pools · .* · 75\u00a0%\u00a0of\u00a0the\u00a0total$/,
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

  test('a bill without a charge has nothing to compare with', () => {
    const { chargedCU: _, ...unchecked } = bill;
    expect(statementStatus(usageToStatement(unchecked))).toEqual({
      state: 'Information',
      text: 'No charged amount to compare',
    });
  });

  test('a bill matches or differs from the charge, and says by how much', () => {
    const statement = usageToStatement(bill);
    const matching = {
      ...statement,
      check: { chargedCU: statement.totalCU, difference: 0 },
    };
    expect(statementStatus(matching)).toEqual({
      state: 'Positive',
      text: 'Matches the amount charged',
    });

    // Charged 100 CU more than the prices add up to, at the bill's rate.
    const lessThanCharged = {
      ...statement,
      rate: 0.5,
      check: {
        chargedCU: statement.totalCU + 100,
        difference: -100,
      },
    };
    expect(statementStatus(lessThanCharged)).toEqual({
      state: 'Critical',
      text: '50,00 EUR less than charged',
    });
    expect(mismatchText(lessThanCharged.check)).toBe(
      "The billing service charged 457,12 CU, 100,00 CU more than this calculator's prices add up to. The charges below explain 357,12 CU.",
    );

    const moreThanCharged = {
      ...statement,
      rate: 0.5,
      check: { chargedCU: statement.totalCU - 40, difference: 40 },
    };
    expect(statementStatus(moreThanCharged).text).toBe(
      '20,00 EUR more than charged',
    );
    expect(mismatchText(moreThanCharged.check)).toContain(
      '40,00 CU less than this calculator',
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
  test('rounding an estimate leaves metered charges at full precision', () => {
    const statement = usageToStatement(bill);
    expect(statementView(statement, '10').amount).toBe('339,26 EUR');
    expect(chargeGroups(statement, '10').used[0].lines[0].cu).toBe('357,12 CU');
    expect(statementView(estimate(0.86), '10').amount).toBe('90 EUR');
  });

  test('an estimate follows the billing period', () => {
    const view = statementView(estimate());
    expect(view).toMatchObject({
      billed: false,
      title: 'Cost Explanation',
      subline: 'Estimate, not an invoice',
      heroLabel: 'Estimated Cost',
      mismatch: false,
      lineCount: 3,
      hasScaleOut: true,
    });
    expect(view.heroCaption).toMatch(/^per month · .+ CU$/);
  });

  test('a bill is named after its runtime and keeps its own period', () => {
    const statement = usageToStatement(bill);
    const view = statementView(statement);
    expect(view.billed).toBe(true);
    expect(view.title).toBe('Cost Statement · prod-eu10');
    expect(view.subline).toBe(statement.period);
    expect(view.heroCaption).toMatch(
      new RegExp(`^${statement.period} · .+ CU$`),
    );
  });

  test('a bill is "billed" only when it matches the charge', () => {
    const statement = usageToStatement(bill);
    const { totalCU } = statement;
    const label = (chargedCU?: number) =>
      statementView(usageToStatement({ ...bill, chargedCU })).heroLabel;
    expect(label(totalCU)).toBe('Amount Billed');
    expect(label(totalCU * 2)).toBe('Cost at Calculator Prices');
    expect(label(undefined)).toBe('Cost at Calculator Prices');
  });

  test('the calculation ends in the same words as the hero', () => {
    const { totalCU } = usageToStatement(bill);
    const result = (chargedCU?: number) =>
      calculationRows(usageToStatement({ ...bill, chargedCU })).rows.at(-1)
        ?.label;
    expect(result(totalCU)).toBe('Amount Billed');
    expect(result(totalCU * 2)).toBe('Cost at Calculator Prices');
    expect(result(undefined)).toBe('Cost at Calculator Prices');
  });

  test('a bill that differs states what it was charged', () => {
    const { totalCU } = usageToStatement(bill);
    const view = statementView(
      usageToStatement({ ...bill, chargedCU: totalCU * 2 }),
    );
    expect(view.charged).toEqual({
      cu: '714,24 CU',
      amount: '678,53 EUR',
    });
    expect(
      statementView(usageToStatement({ ...bill, chargedCU: totalCU })).charged,
    ).toBeNull();
  });
});
