import config from '../config.json';

const FALLBACK_LOCALE = 'en-US';

// Numbers and dates follow the browser, so 1.234,56 and 1,234.56 both read
// the way their reader writes them. The currency stays what the price list
// is in.
let locale =
  (typeof navigator !== 'undefined' && navigator.language) || FALLBACK_LOCALE;

export const getLocale = () => locale;

// The character this locale writes between whole and fractional part.
export const decimalSeparator = () =>
  new Intl.NumberFormat(locale)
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

export function formatCost(num: number): string {
  return num.toLocaleString(locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

// An amount in two parts, "1.234" and ",56", for headlines that set the whole
// part larger. Splits where the locale puts its decimal separator.
export function formatCostParts(num: number): { whole: string; rest: string } {
  const parts = new Intl.NumberFormat(locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).formatToParts(num);
  const at = parts.findIndex(({ type }) => type === 'decimal');
  const join = (list: Intl.NumberFormatPart[]) =>
    list.map(({ value }) => value).join('');
  return at === -1
    ? { whole: join(parts), rest: '' }
    : { whole: join(parts.slice(0, at)), rest: join(parts.slice(at)) };
}

// Whole counts stay whole; averages (estimated node counts) get two decimals.
export function formatCount(num: number): string {
  return formatNumber(num, Number.isInteger(num) ? 0 : 2);
}

// For unit prices and counts in formulas: no trailing zeros beyond two
// decimals, but enough precision to show rates like 0,02.
export function formatNumber(num: number, maxDecimals = 4): string {
  return num.toLocaleString(locale, {
    minimumFractionDigits: Number.isInteger(num) ? 0 : Math.min(2, maxDecimals),
    maximumFractionDigits: maxDecimals,
  });
}

export const formatCU = (num: number) => `${formatCost(num)} CU`;

export const formatCurrency = (num: number) =>
  `${formatCost(num)} ${config.CurrencyCode}`;

export const formatPercent = (share: number) =>
  `${(share * 100).toLocaleString(locale, { maximumFractionDigits: 0 })} %`;

export const plural = (count: number, word: string) =>
  `${formatNumber(count)} ${word}${count === 1 ? '' : 's'}`;
