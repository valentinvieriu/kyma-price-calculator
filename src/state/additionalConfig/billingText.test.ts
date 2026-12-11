import { describe, expect, test } from 'vite-plus/test';
import {
  CONVERSION_RATE_HINT,
  HOURS_HINT,
  HOUR_PRESETS,
  presetHours,
} from './billingText';

describe('billing editor data', () => {
  test('offers a day, a week and a full month', () => {
    expect(HOUR_PRESETS).toEqual([
      { label: '1 day', hours: 24 },
      { label: '1 week', hours: 168 },
      { label: '1 month', hours: 720 },
    ]);
  });

  test('reads preset hours from a button attribute', () => {
    expect(presetHours('168')).toBe(168);
    expect(presetHours(undefined)).toBeNull();
    expect(presetHours('')).toBeNull();
    expect(presetHours('abc')).toBeNull();
    expect(presetHours('0')).toBeNull();
  });

  test('hints quote the configured defaults', () => {
    expect(HOURS_HINT).toContain('720 h');
    expect(CONVERSION_RATE_HINT).toContain('keep 1.00');
  });
});
