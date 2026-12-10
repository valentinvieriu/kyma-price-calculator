import { createStore } from 'jotai';
import { beforeEach, describe, expect, test } from 'vite-plus/test';
import { timeConsumptionState } from '../additionalConfig/timeConsumptionState';
import { baseMachineSetupState } from '../nodes/machineSetupState';
import { selectedScenarioAtom } from '../scenarioState';
import { buildSummaryHeadline, summaryHeadlineAtom } from './summaryHeadline';

const input = {
  hours: 720,
  loadLabel: 'Business hours',
  totals: { CC: 1306.368, CU: 1306.368 },
  minCC: 777.6,
  maxCC: 5184,
};

describe('buildSummaryHeadline', () => {
  test('estimated scenario names the load and the autoscaling ceiling', () => {
    expect(
      buildSummaryHeadline({ ...input, scenario: 'estimated', canScale: true }),
    ).toEqual({
      scenario: 'estimated',
      canScale: true,
      title: 'Estimated monthly cost',
      subtitle: 'Load: Business hours · up to 5.184,00 € with autoscaling',
      totalCC: 1306.368,
      totalCU: 1306.368,
      prefix: '≈ ',
      autoscalingHint: 'up to 5.184,00 € with autoscaling',
      periodUnit: 'month',
      periodPerUnit: '/ month',
    });
  });

  test('minimum scenario', () => {
    const headline = buildSummaryHeadline({
      ...input,
      scenario: 'min',
      canScale: true,
    });
    expect(headline.title).toBe('Minimum monthly cost');
    expect(headline.subtitle).toBe('Every pool at minimum · no scale-out');
    expect(headline.prefix).toBe('Min ');
    expect(headline.autoscalingHint).toBe('up to 5.184,00 € with autoscaling');
  });

  test('maximum scenario gives the factor over the minimum', () => {
    const headline = buildSummaryHeadline({
      ...input,
      scenario: 'max',
      canScale: true,
    });
    expect(headline.title).toBe('Maximum monthly cost');
    expect(headline.subtitle).toBe('Every pool at maximum · 6,7× the minimum');
    expect(headline.prefix).toBe('Max ');
  });

  test('maximum over a free minimum falls back to a factor of 1', () => {
    const headline = buildSummaryHeadline({
      ...input,
      minCC: 0,
      scenario: 'max',
      canScale: true,
    });
    expect(headline.subtitle).toBe('Every pool at maximum · 1× the minimum');
  });

  test('fixed pools have no autoscaling hint and always read as an estimate', () => {
    const headline = buildSummaryHeadline({
      ...input,
      scenario: 'estimated',
      canScale: false,
    });
    expect(headline.title).toBe('Estimated monthly cost');
    expect(headline.subtitle).toBe('Pools have a fixed size');
    expect(headline.prefix).toBe('≈ ');
    expect(headline.autoscalingHint).toBeNull();
  });

  test('describes a custom billing period', () => {
    const headline = buildSummaryHeadline({
      ...input,
      hours: 500,
      scenario: 'estimated',
      canScale: true,
    });
    expect(headline.title).toBe('Estimated cost (500 h)');
    expect(headline.periodUnit).toBe('500 h');
    expect(headline.periodPerUnit).toBe('/ 500 h');
  });
});

describe('summaryHeadlineAtom', () => {
  let store: ReturnType<typeof createStore>;
  beforeEach(() => {
    store = createStore();
  });

  test('follows the inspected scenario', () => {
    expect(store.get(summaryHeadlineAtom)).toMatchObject({
      scenario: 'estimated',
      canScale: true,
      prefix: '≈ ',
    });
    expect(store.get(summaryHeadlineAtom).totalCU).toBeCloseTo(1306.368, 6);

    store.set(selectedScenarioAtom, 'min');
    const min = store.get(summaryHeadlineAtom);
    expect(min.prefix).toBe('Min ');
    expect(min.totalCC).toBeCloseTo(777.6, 6);

    store.set(selectedScenarioAtom, 'max');
    const max = store.get(summaryHeadlineAtom);
    expect(max.prefix).toBe('Max ');
    expect(max.totalCC).toBeCloseTo(5184, 6);
    expect(max.subtitle).toBe('Every pool at maximum · 6,7× the minimum');
  });

  test('is fixed and estimated when no pool can scale', () => {
    store.set(selectedScenarioAtom, 'max');
    store.set(baseMachineSetupState, {
      ...store.get(baseMachineSetupState),
      maxAutoscaler: 3,
    });
    const headline = store.get(summaryHeadlineAtom);
    expect(headline.scenario).toBe('estimated');
    expect(headline.canScale).toBe(false);
    expect(headline.subtitle).toBe('Pools have a fixed size');
    expect(headline.autoscalingHint).toBeNull();
  });

  test('follows the running hours', () => {
    store.set(timeConsumptionState, 24);
    const headline = store.get(summaryHeadlineAtom);
    expect(headline.title).toBe('Estimated daily cost');
    expect(headline.periodPerUnit).toBe('/ day');
  });
});
