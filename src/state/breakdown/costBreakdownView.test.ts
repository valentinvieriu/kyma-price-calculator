import { createStore } from 'jotai';
import { beforeEach, describe, expect, test } from 'vite-plus/test';
import { baseMachineSetupState } from '../nodes/machineSetupState';
import { selectedScenarioAtom } from '../scenarioState';
import {
  buildCostBreakdownView,
  costBreakdownViewAtom,
} from './costBreakdownView';
import type { CostCategory } from './costCategories';
import type { CostLineGroup } from './costLines';

const category = (
  id: CostCategory['id'],
  cu: number,
  minCu = cu,
  maxCu = cu,
): CostCategory => ({ id, label: id, cu, minCu, maxCu, color: 'red' });

const group = (id: CostLineGroup['id'], cus: number[]): CostLineGroup => ({
  id,
  header: id,
  color: 'red',
  lines: cus.map((cu, index) => ({
    text: `line ${index}`,
    description: '',
    cu,
    shade: 0,
  })),
});

const categories = [
  category('nodes-cost', 75, 50, 100),
  category('storage-cost', 25),
  category('additional-cost', 0),
];
const groups = [
  group('nodes-cost', [50, 25]),
  group('storage-cost', [25]),
  group('additional-cost', []),
];

describe('buildCostBreakdownView', () => {
  test('sums categories into the total and shares', () => {
    const view = buildCostBreakdownView(categories, groups, 'estimated', true);
    expect(view.total).toBe(100);
    expect(view.legend.map(({ id, share }) => [id, share])).toEqual([
      ['nodes-cost', 0.75],
      ['storage-cost', 0.25],
      ['additional-cost', 0],
    ]);
  });

  test('keeps only groups with lines, with their category totals', () => {
    const view = buildCostBreakdownView(categories, groups, 'estimated', true);
    expect(view.groups.map(({ id }) => id)).toEqual([
      'nodes-cost',
      'storage-cost',
    ]);
    expect(view.groups[0]).toMatchObject({ categoryCU: 75, share: 0.75 });
    expect(view.groups[0].lines).toHaveLength(2);
  });

  test('reports the scaling range only for categories that depend on it', () => {
    const { legend } = buildCostBreakdownView(
      categories,
      groups,
      'estimated',
      true,
    );
    expect(legend[0].scaling).toEqual({ minCu: 50, maxCu: 100 });
    expect(legend[1].scaling).toBeNull();
  });

  test('has zero shares when nothing is billed', () => {
    const view = buildCostBreakdownView(
      [category('nodes-cost', 0)],
      [group('nodes-cost', [0])],
      'estimated',
      true,
    );
    expect(view.total).toBe(0);
    expect(view.groups[0].share).toBe(0);
    expect(view.legend[0].share).toBe(0);
  });

  test('titles the breakdown by scenario, or generically for fixed pools', () => {
    const title = (scenario: 'min' | 'estimated' | 'max', canScale = true) =>
      buildCostBreakdownView(categories, groups, scenario, canScale).title;
    expect(title('min')).toBe('Breakdown of the minimum');
    expect(title('estimated')).toBe('Breakdown of the estimate');
    expect(title('max')).toBe('Breakdown of the maximum');
    expect(title('estimated', false)).toBe('Cost breakdown');
  });
});

describe('costBreakdownViewAtom', () => {
  let store: ReturnType<typeof createStore>;
  beforeEach(() => {
    store = createStore();
  });

  test('follows the inspected scenario', () => {
    store.set(selectedScenarioAtom, 'min');
    const min = store.get(costBreakdownViewAtom);
    expect(min.title).toBe('Breakdown of the minimum');
    expect(min.total).toBeCloseTo(777.6, 6);
    expect(min.groups[0].lines).toHaveLength(1);
    expect(min.legend[0].scaling).not.toBeNull();

    store.set(selectedScenarioAtom, 'max');
    const max = store.get(costBreakdownViewAtom);
    expect(max.total).toBeCloseTo(5184, 6);
    expect(max.groups[0].lines).toHaveLength(2);
  });

  test('uses the generic title and no scaling range for fixed pools', () => {
    store.set(baseMachineSetupState, {
      ...store.get(baseMachineSetupState),
      maxAutoscaler: 3,
    });
    const view = store.get(costBreakdownViewAtom);
    expect(view.title).toBe('Cost breakdown');
    expect(view.legend.every(({ scaling }) => scaling === null)).toBe(true);
  });
});
