import { describe, expect, test } from 'vite-plus/test';
import { MONTHLY_HOURS, describeBillingPeriod } from './billingPeriod';

describe('describeBillingPeriod', () => {
  test('uses monthly labels for a 720-hour month', () => {
    const period = describeBillingPeriod(720);
    expect(period.perUnit).toBe('/ month');
    expect(period.summaryTitle('estimated', true)).toBe(
      'Estimated monthly cost',
    );
    expect(period.summaryTitle('min', true)).toBe('Minimum monthly cost');
    expect(period.summaryTitle('max', true)).toBe('Maximum monthly cost');
    expect(period.summaryTitle('max', false)).toBe('Estimated monthly cost');
  });

  test('adapts labels for daily, weekly and custom durations', () => {
    expect(describeBillingPeriod(24).perUnit).toBe('/ day');
    expect(describeBillingPeriod(24).summaryTitle('estimated', true)).toBe(
      'Estimated daily cost',
    );

    expect(describeBillingPeriod(168).perUnit).toBe('/ week');
    expect(describeBillingPeriod(168).summaryTitle('min', true)).toBe(
      'Minimum weekly cost',
    );

    const custom = describeBillingPeriod(160);
    expect(custom.perUnit).toBe('/ 160 h');
    expect(custom.summaryTitle('estimated', true)).toBe(
      'Estimated cost (160 h)',
    );
    expect(custom.usageRowLabel).toBe('Usage (160 h)');
  });

  test('keeps the full set of labels for each duration', () => {
    const { summaryTitle: _month, ...month } = describeBillingPeriod(720);
    expect(month).toEqual({
      unit: 'month',
      perUnit: '/ month',
      presetLabel: '1 month',
      hoursRowLabel: 'Running Hours per Month',
      usageRowLabel: 'Monthly Usage',
      costRowLabel: 'Monthly Cost',
    });
    const { summaryTitle: _week, ...week } = describeBillingPeriod(168);
    expect(week).toEqual({
      unit: 'week',
      perUnit: '/ week',
      presetLabel: '1 week',
      hoursRowLabel: 'Running Hours per Week',
      usageRowLabel: 'Weekly Usage',
      costRowLabel: 'Weekly Cost',
    });
    const { summaryTitle: _day, ...day } = describeBillingPeriod(24);
    expect(day).toEqual({
      unit: 'day',
      perUnit: '/ day',
      presetLabel: '1 day',
      hoursRowLabel: 'Running Hours per Day',
      usageRowLabel: 'Daily Usage',
      costRowLabel: 'Daily Cost',
    });
    const { summaryTitle: _custom, ...custom } = describeBillingPeriod(500);
    expect(custom).toEqual({
      unit: '500 h',
      perUnit: '/ 500 h',
      presetLabel: '500 h',
      hoursRowLabel: 'Running Hours',
      usageRowLabel: 'Usage (500 h)',
      costRowLabel: 'Total Cost (500 h)',
    });
  });

  test('takes the monthly hours from config', () => {
    expect(MONTHLY_HOURS).toBe(720);
    expect(describeBillingPeriod(MONTHLY_HOURS).unit).toBe('month');
  });
});
