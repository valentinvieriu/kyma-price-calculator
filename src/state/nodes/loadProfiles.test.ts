import { describe, expect, test } from 'vite-plus/test';
import {
  averageNodes,
  hoursAtMax,
  LOAD_PROFILES,
  loadProfileLabel,
  poolsLoadLabel,
} from './loadProfiles';

const pool = (
  minAutoscaler: number,
  maxAutoscaler: number,
  loadPercent: number,
) => ({
  minAutoscaler,
  maxAutoscaler,
  loadPercent,
});

describe('load profiles', () => {
  test('weekly illustrations use the same share of hours as the estimate', () => {
    expect(
      LOAD_PROFILES.map(({ label, peakDays, peakHours }) => [
        label,
        peakDays,
        Math.round(peakHours),
      ]),
    ).toEqual([
      ['Steady', 0, 0],
      ['Daily peaks', 5, 4],
      ['Business hours', 5, 10],
      ['Heavy use', 7, 14],
    ]);
    for (const { peakDays, peakHours, percent } of LOAD_PROFILES) {
      expect(peakDays * peakHours).toBeCloseTo(hoursAtMax(168, percent));
    }
  });

  test('names profiles and describes custom shares', () => {
    expect(loadProfileLabel(12)).toBe('Daily peaks');
    expect(loadProfileLabel(30)).toBe('Business hours');
    expect(loadProfileLabel(20)).toBe('20 % at maximum');
  });

  test('averages the nodes between minimum and maximum', () => {
    expect(averageNodes(3, 20, 12)).toBeCloseTo(5.04, 10);
    expect(averageNodes(3, 3, 50)).toBe(3);
  });

  test('summarises the load of the pools that can scale', () => {
    expect(poolsLoadLabel([pool(3, 20, 12), pool(2, 2, 60)])).toBe(
      'Daily peaks',
    );
    expect(poolsLoadLabel([pool(3, 20, 12), pool(2, 4, 60)])).toBe(
      'Set per pool',
    );
  });

  test('turns a load share into hours at maximum', () => {
    expect(hoursAtMax(730, 12)).toBeCloseTo(87.6, 10);
    expect(hoursAtMax(730, 0)).toBe(0);
    expect(hoursAtMax(730, 100)).toBe(730);
  });
});
