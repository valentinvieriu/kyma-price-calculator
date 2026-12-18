import type { CostRange } from '../state/costState';
import config from '../config.json';

const FALLBACK_LOCALE = 'en-US';

// Numbers and dates follow the browser, so 1.234,56 and 1,234.56 both read
// the way their reader writes them. The currency stays what the price list
// is in.
let locale =
  (typeof navigator !== 'undefined' && navigator.language) || FALLBACK_LOCALE;

// The character this locale writes between whole and fractional part.
export const getLocale = () => locale;

export const decimalSeparator = (language = locale) =>
  new Intl.NumberFormat(language)
    .formatToParts(1.1)
    .find(({ type }) => type === 'decimal')?.value ?? '.';

// For tests, which assert on one locale whatever machine runs them.
export function setLocale(next: string) {
  locale = next;
}

// Dates for the page, e.g. a billing period. Always UTC: a billing date is a
// calendar day, not a moment.
export function dateFormat(options: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat(locale, { ...options, timeZone: 'UTC' });
}

// A small charge or share should never look free. Only round for display,
// after the calculator has added the original amounts.
function formatWhole(num: number, increment = 1): string {
  const rounded = Math.round(num / increment) * increment;
  return num > 0 && rounded === 0
    ? `<${formatNumber(increment)}`
    : formatNumber(rounded, 0);
}

export const COST_PRECISIONS = ['full', '1', '5', '10'] as const;
export type CostPrecision = (typeof COST_PRECISIONS)[number];
export const DEFAULT_PRECISION: CostPrecision = '1';

export function formatCost(
  num: number,
  precision: CostPrecision = DEFAULT_PRECISION,
): string {
  if (precision !== 'full') return formatWhole(num, Number(precision));
  return num.toLocaleString(locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

// Whole counts stay whole; averages (estimated node counts) get two decimals.
export function formatCount(num: number): string {
  return formatNumber(num, Number.isInteger(num) ? 0 : 2);
}

export const formatAverage = (
  num: number,
  precision: CostPrecision = DEFAULT_PRECISION,
) => (precision === 'full' ? formatCount(num) : formatWhole(num));

// For unit prices and counts in formulas: no trailing zeros beyond two
// decimals, but enough precision to show rates like 0,02.
export function formatNumber(num: number, maxDecimals = 4): string {
  return num.toLocaleString(locale, {
    minimumFractionDigits: Number.isInteger(num) ? 0 : Math.min(2, maxDecimals),
    maximumFractionDigits: maxDecimals,
  });
}

// The Discovery Center estimator takes whole Capacity Units only. Round to the
// cent first so float noise (778.0000000001) does not cost a unit, then up.
export const wholeCapacityUnits = (cu: number) =>
  Math.ceil(Math.round(cu * 100) / 100);

// The increment is in currency. Rounding CU to the same increment would
// misstate usage, especially at a discounted conversion rate.
export const formatCUValue = (
  num: number,
  precision: CostPrecision = DEFAULT_PRECISION,
) => (precision === 'full' ? formatCost(num, 'full') : formatWhole(num));

export const formatCU = (num: number, precision?: CostPrecision) =>
  `${formatCUValue(num, precision)} CU`;

export const formatCurrency = (num: number, precision?: CostPrecision) =>
  `${formatCost(num, precision)} ${config.CurrencyCode}`;

export const formatPercent = (share: number) => `${formatWhole(share * 100)} %`;

export const plural = (count: number, word: string) =>
  `${formatNumber(count)} ${word}${count === 1 ? '' : 's'}`;

// The active card and its compact counterpart publish one answer.
export function formatEstimate(
  label: string,
  total: CostRange['estimated'],
  unit: string,
  precision: CostPrecision,
  range?: CostRange,
) {
  const result = `${label} · ${formatCurrency(total.CC, precision)} · ${formatCU(total.CU, precision)} per ${unit}`;
  return range
    ? `${result} · ${formatCurrency(range.min.CC, precision)} – ${formatCurrency(range.max.CC, precision)}`
    : result;
}
