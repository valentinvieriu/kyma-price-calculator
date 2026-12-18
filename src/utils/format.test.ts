import { afterEach, describe, expect, test } from 'vite-plus/test';
import {
  formatCost,
  formatCU,
  formatCurrency,
  formatEstimate,
  formatNumber,
  formatPercent,
  setLocale,
  wholeCapacityUnits,
} from './format';

afterEach(() => setLocale('de-DE'));

describe('format follows the locale', () => {
  test('German groups with dots and has a decimal comma', () => {
    expect(formatCost(1234.5)).toBe('1.235');
    expect(formatCost(1234.5, 'full')).toBe('1.234,50');
    expect(formatPercent(0.25)).toMatch(/^25\s%$/);
  });

  test('English groups with commas and has a decimal point', () => {
    setLocale('en-US');
    expect(formatCost(1234.25)).toBe('1,234');
    expect(formatCost(1234.5, 'full')).toBe('1,234.50');
    expect(formatNumber(0.0225)).toBe('0.0225');
    expect(formatNumber(3)).toBe('3');
  });

  test('the answer rounds each amount and keeps the price list currency', () => {
    setLocale('en-US');
    const estimated = { CU: 777.6, CC: 622.08 };
    expect(
      formatEstimate('Estimated', estimated, 'month', '1', {
        min: estimated,
        estimated,
        max: { CU: 5184, CC: 4147.2 },
      }),
    ).toBe('Estimated · 622 EUR · 778 CU per month · 622 EUR – 4,147 EUR');
    expect(formatCurrency(0.8, 'full')).toBe('0.80 EUR');
    expect(formatCU(777.6, 'full')).toBe('777.60 CU');
  });

  test.each([
    ['full', '1.232,78 EUR', '181,44 CU'],
    ['1', '1.233 EUR', '181 CU'],
    ['5', '1.235 EUR', '181 CU'],
    ['10', '1.230 EUR', '181 CU'],
  ] as const)(
    'precision %s only applies the increment to money',
    (precision, amount, cu) => {
      expect(formatCurrency(1232.78, precision)).toBe(amount);
      expect(formatCU(181.44, precision)).toBe(cu);
    },
  );

  test('distinguishes tiny estimates and shares from zero', () => {
    expect(formatCU(0)).toBe('0 CU');
    expect(formatCurrency(0.02)).toBe('<1 EUR');
    expect(formatCurrency(2.49, '5')).toBe('<5 EUR');
    expect(formatCurrency(2.5, '5')).toBe('5 EUR');
    expect(formatCurrency(4, '10')).toBe('<10 EUR');
    expect(formatCurrency(0, '10')).toBe('0 EUR');
    expect(formatCU(0.499)).toBe('<1 CU');
    expect(formatCU(0.5)).toBe('1 CU');
    expect(formatPercent(0)).toBe('0 %');
    expect(formatPercent(0.0025)).toBe('<1 %');
    expect(formatPercent(0.2575)).toBe('26 %');
  });

  test('copying for Discovery Center still rounds up', () => {
    expect(formatCU(181.44)).toBe('181 CU');
    expect(wholeCapacityUnits(181.44)).toBe(182);
  });
});

describe('wholeCapacityUnits', () => {
  test('rounds up to the next whole unit', () => {
    expect(wholeCapacityUnits(777.6)).toBe(778);
    expect(wholeCapacityUnits(1010.88)).toBe(1011);
  });

  test('float noise does not cost a unit', () => {
    expect(wholeCapacityUnits(778.0000000001)).toBe(778);
    expect(wholeCapacityUnits(778)).toBe(778);
  });

  test('zero stays zero', () => {
    expect(wholeCapacityUnits(0)).toBe(0);
  });
});
