import { createStore } from 'jotai';
import { beforeEach, describe, expect, test } from 'vite-plus/test';
import type { CostRange } from '../costState';
import { baseMachineSetupState } from '../nodes/machineSetupState';
import { selectedScenarioAtom } from '../scenarioState';
import {
  buildCostRangeView,
  buildScenarioOptions,
  costRangeViewAtom,
} from './scenarioOptions';

const totals = (CU: number) => ({ CU, CC: CU });
const range: CostRange = {
  min: totals(100),
  estimated: totals(150),
  max: totals(400),
};

describe('buildScenarioOptions', () => {
  test('lists minimum, estimated and maximum with the max/min factor', () => {
    expect(buildScenarioOptions(range)).toEqual([
      {
        key: 'min',
        id: 'cost-range-min',
        label: 'Minimum',
        value: '100,00 €',
        detail: '100,00 CU',
      },
      {
        key: 'estimated',
        id: 'cost-range-estimated',
        label: 'Estimated',
        value: '150,00 €',
        detail: '150,00 CU',
      },
      {
        key: 'max',
        id: 'cost-range-max',
        label: 'Maximum',
        value: '400,00 €',
        detail: '4× the minimum',
      },
    ]);
  });

  test('uses a factor of 1 without a minimum cost', () => {
    const free = { ...range, min: totals(0) };
    expect(buildScenarioOptions(free)[2].detail).toBe('1× the minimum');
  });
});

describe('buildCostRangeView', () => {
  test('sizes the track as fractions of the maximum', () => {
    expect(buildCostRangeView(range, 'estimated', true, 'Daily peaks')).toEqual(
      {
        canScale: true,
        loadLabel: 'Daily peaks',
        scenario: 'estimated',
        options: buildScenarioOptions(range),
        minWidth: 0.25,
        scaleOutWidth: 0.125,
        markerPosition: 0.375,
      },
    );
  });

  test('has no scale-out at the minimum and fills the track at the maximum', () => {
    const atMin = buildCostRangeView(range, 'min', true, '');
    expect(atMin.scaleOutWidth).toBe(0);
    expect(atMin.markerPosition).toBe(0.25);
    const atMax = buildCostRangeView(range, 'max', true, '');
    expect(atMax.scaleOutWidth).toBe(0.75);
    expect(atMax.markerPosition).toBe(1);
  });

  test('is all zero when nothing costs anything', () => {
    const zero: CostRange = {
      min: totals(0),
      estimated: totals(0),
      max: totals(0),
    };
    expect(buildCostRangeView(zero, 'max', true, '')).toMatchObject({
      minWidth: 0,
      scaleOutWidth: 0,
      markerPosition: 0,
    });
  });
});

describe('scenario range atoms', () => {
  let store: ReturnType<typeof createStore>;
  beforeEach(() => {
    store = createStore();
    // Daily peaks (12 % at maximum), not the steady default.
    store.set(baseMachineSetupState, {
      ...store.get(baseMachineSetupState),
      loadPercent: 12,
    });
  });

  test('derive from the configured pools and the inspected scenario', () => {
    const estimated = store.get(costRangeViewAtom);
    expect(estimated.options.map(({ key }) => key)).toEqual([
      'min',
      'estimated',
      'max',
    ]);
    expect(estimated.options[0].detail).toBe('777,60 CU');
    expect(estimated.canScale).toBe(true);
    expect(estimated.scenario).toBe('estimated');
    expect(estimated.minWidth).toBeCloseTo(777.6 / 5184, 9);
    expect(estimated.markerPosition).toBeCloseTo(1306.368 / 5184, 9);

    store.set(selectedScenarioAtom, 'max');
    const max = store.get(costRangeViewAtom);
    expect(max.markerPosition).toBe(1);
    expect(max.minWidth + max.scaleOutWidth).toBeCloseTo(1, 9);
  });

  test('flags pools that cannot scale', () => {
    store.set(baseMachineSetupState, {
      ...store.get(baseMachineSetupState),
      maxAutoscaler: 3,
    });
    expect(store.get(costRangeViewAtom).canScale).toBe(false);
  });
});
