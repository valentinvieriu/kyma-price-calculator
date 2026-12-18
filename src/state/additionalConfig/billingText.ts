import config from '../../config.json';

const { TimeConsumption } = config;

// Common durations for a quick "what does this cost for…" check.
export const HOUR_PRESETS: readonly { label: string; hours: number }[] = [
  { label: '1 Day', hours: 24 },
  { label: '1 Week', hours: 7 * 24 },
  { label: '1 Month', hours: TimeConsumption.Default },
];

// A custom duration belongs in Running Hours, never in the preset group.
export function presetHours(value: string | null | undefined): number | null {
  return (
    HOUR_PRESETS.find((item) => String(item.hours) === value)?.hours ?? null
  );
}
