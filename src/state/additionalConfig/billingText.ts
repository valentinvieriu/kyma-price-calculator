import config from '../../config.json';

const { TimeConsumption } = config;

// Common durations for a quick "what does this cost for…" check.
export const HOUR_PRESETS: readonly { label: string; hours: number }[] = [
  { label: '1 Day', hours: 24 },
  { label: '1 Week', hours: 7 * 24 },
  { label: '1 Month', hours: TimeConsumption.Default },
];

// Reads the hours of a selected preset button; null when missing or invalid.
export function presetHours(value: string | undefined): number | null {
  const hours = Number(value);
  return hours > 0 ? hours : null;
}
