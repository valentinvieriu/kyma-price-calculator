import { createStore } from 'jotai';
import { describe, expect, test } from 'vite-plus/test';
import { applyConversionRateState } from '../additionalConfig/applyConversionRateState';
import { timeConsumptionState } from '../additionalConfig/timeConsumptionState';
import { selectedScenarioAtom } from '../scenarioState';
import { buildCalculationView, calculationViewAtom } from './calculationView';

describe('buildCalculationView', () => {
  test('lays out the equation from hourly usage to the cost', () => {
    expect(buildCalculationView(720, 0.5, { CU: 1080, CC: 540 })).toEqual({
      hoursLabel: '720 h',
      rateLabel: '0,50 EUR/CU',
      rows: [
        { label: 'Your Cluster, per Hour', value: '1,50 CU/h' },
        { operator: '×', label: 'Running Hours per Month', value: '720 h' },
        { operator: '=', label: 'Monthly Usage', value: '1.080,00 CU' },
        { operator: '×', label: 'Conversion Rate', value: '0,50 EUR/CU' },
        {
          operator: '=',
          label: 'Monthly Cost',
          value: '540,00 EUR',
          result: true,
        },
      ],
    });
  });

  test('shows hourly usage with up to six decimals', () => {
    const { rows } = buildCalculationView(720, 1, {
      CU: 720 * 0.000625,
      CC: 0,
    });
    expect(rows[0].value).toBe('0,000625 CU/h');
  });

  test('words the rows for a custom number of hours', () => {
    const { rows } = buildCalculationView(500, 1, { CU: 500, CC: 500 });
    expect(rows.map(({ label }) => label)).toEqual([
      'Your Cluster, per Hour',
      'Running Hours',
      'Usage (500 h)',
      'Conversion Rate',
      'Total Cost (500 h)',
    ]);
  });
});

describe('calculationViewAtom', () => {
  test('follows the assumptions and the inspected scenario', () => {
    const store = createStore();
    store.set(selectedScenarioAtom, 'min');
    store.set(timeConsumptionState, 24);
    store.set(applyConversionRateState, 0.5);
    const view = store.get(calculationViewAtom);
    expect(view.hoursLabel).toBe('24 h');
    expect(view.rateLabel).toBe('0,50 EUR/CU');
    expect(view.rows[1]).toMatchObject({ label: 'Running Hours per Day' });
    // Minimum: 777.6 CU a month over 24 h at 0.5 per CU.
    expect(view.rows.at(-1)?.value).toBe(
      `${(((777.6 / 720) * 24) / 2).toFixed(2).replace('.', ',')} EUR`,
    );
  });
});
