import { describe, expect, test } from 'vite-plus/test';
import { HOUR_PRESETS, presetHours } from './billingText';

describe('billing editor data', () => {
  test('offers a day, a week and a full month', () => {
    expect(HOUR_PRESETS).toEqual([
      { label: '1 Day', hours: 24 },
      { label: '1 Week', hours: 168 },
      { label: '1 Month', hours: 720 },
    ]);
  });

  test('accepts only current preset values', () => {
    expect(presetHours('168')).toBe(168);
    expect(presetHours(null)).toBeNull();
    expect(presetHours('37')).toBeNull();
    expect(presetHours(undefined)).toBeNull();
    expect(presetHours('')).toBeNull();
    expect(presetHours('abc')).toBeNull();
    expect(presetHours('0')).toBeNull();
  });
});
