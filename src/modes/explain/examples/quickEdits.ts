import { checkDiffers, usageToStatement } from '../statement';
import { parseUsage } from '../usageStatement';
import { encodeJson } from '../../../utils/base64url';
import { ChargeCheck } from './examples';

// The link builder's quick controls: each rewrites the edited JSON the way a
// common experiment needs, and leaves everything else as it is. They work on
// whatever the JSON holds, valid or not, so a refused statement can be
// changed too.

export type JsonObject = Record<string, unknown>;

// The edited text as an object, or null when it is not one.
export function readObject(text: string): JsonObject | null {
  try {
    const value: unknown = JSON.parse(text);
    return value && typeof value === 'object' && !Array.isArray(value)
      ? (value as JsonObject)
      : null;
  } catch {
    return null;
  }
}

const round = (value: number, decimals: number) =>
  Math.round(value * 10 ** decimals) / 10 ** decimals;

export const setRate = (usage: JsonObject, rate: number): JsonObject => ({
  ...usage,
  rate,
});

export const setConversionRate = (
  config: JsonObject,
  rate: number,
): JsonObject => ({ ...config, conversionRate: rate });

export const setPeriod = (
  usage: JsonObject,
  start: string,
  end: string,
): JsonObject => ({ ...usage, period: { start, end } });

// Every node-hour times the factor, to two decimals; entries that are not
// numbers are left for the parser to name.
export function scaleNodeHours(usage: JsonObject, factor: number): JsonObject {
  if (!Array.isArray(usage.nodes)) return usage;
  return {
    ...usage,
    nodes: usage.nodes.map((node: unknown) =>
      node &&
      typeof node === 'object' &&
      typeof (node as JsonObject).hours === 'number'
        ? {
            ...(node as JsonObject),
            hours: round(((node as JsonObject).hours as number) * factor, 2),
          }
        : node,
    ),
  };
}

// What the charged total is set to: the calculator's sum, 3 % above it, or
// nothing. Null when the statement cannot be priced.
export const CHARGE_DIFFERENCE = 0.03;

export function setCharge(
  usage: JsonObject,
  charge: ChargeCheck,
): JsonObject | null {
  const { chargedCU: _, ...rest } = usage;
  if (charge === 'none') return rest;
  const parsed = parseUsage(encodeJson(rest));
  if (!parsed.ok) return null;
  const total = usageToStatement(parsed.statement).totalCU;
  return {
    ...rest,
    chargedCU: round(
      charge === 'matches' ? total : total * (1 + CHARGE_DIFFERENCE),
      2,
    ),
  };
}

// How a charged total compares with the sum, as the page decides it.
export function chargeCheck(
  chargedCU: number | undefined,
  totalCU: number,
): ChargeCheck {
  if (chargedCU === undefined) return 'none';
  return checkDiffers({ chargedCU, difference: totalCU - chargedCU })
    ? 'differs'
    : 'matches';
}
