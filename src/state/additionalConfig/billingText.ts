import config from '../../config.json';

const { TimeConsumption, ConversionRate } = config;

// Common durations for a quick "what does this cost for…" check.
export const HOUR_PRESETS: readonly { label: string; hours: number }[] = [
  { label: '1 day', hours: 24 },
  { label: '1 week', hours: 7 * 24 },
  { label: '1 month', hours: TimeConsumption.Default },
];

// Reads the hours of a selected preset button; null when missing or invalid.
export function presetHours(value: string | undefined): number | null {
  const hours = Number(value);
  return hours > 0 ? hours : null;
}

export const HOURS_HINT = `A full month is ${TimeConsumption.Default} h. Lower it for clusters that don't run the whole month, or pick a shorter period.`;

export const CONVERSION_RATE_HINT = `What you pay for 1 CU, including any discount. If unsure, keep ${ConversionRate.Default.toFixed(2)} or ask your SAP sales specialist.`;
