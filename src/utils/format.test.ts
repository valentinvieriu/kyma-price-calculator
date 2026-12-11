import { afterEach, describe, expect, test } from 'vite-plus/test';
import {
  formatCost,
  formatCurrency,
  formatNumber,
  formatPercent,
  setLocale,
  wholeCapacityUnits,
} from './format';

afterEach(() => setLocale('de-DE'));

describe('format follows the locale', () => {
  test('German groups with dots and has a decimal comma', () => {
    expect(formatCost(1234.5)).toBe('1.234,50');
    expect(formatPercent(0.25)).toMatch(/^25\s%$/);
  });

  test('English groups with commas and has a decimal point', () => {
    setLocale('en-US');
    expect(formatCost(1234.5)).toBe('1,234.50');
    expect(formatNumber(0.0225)).toBe('0.0225');
    expect(formatNumber(3)).toBe('3');
  });

  test('the currency stays the one of the price list', () => {
    setLocale('en-US');
    expect(formatCurrency(10)).toBe('10.00 EUR');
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
