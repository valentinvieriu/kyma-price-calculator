import { describe, expect, test } from 'vite-plus/test';
import { layoutOptions, MIN_SCALE } from './CostSankey';
import { buildCostFlow } from '../../state/breakdown/costFlow';
import { layoutSankey } from './sankeyLayout';
import type { CostFlowInput } from '../../state/breakdown/costFlow';

// Twelve charges in three categories, like a large estimate.
const input = (count: number): CostFlowInput => ({
  groups: (['nodes-cost', 'storage-cost', 'additional-cost'] as const).map(
    (id, g) => ({
      id,
      header: `Category ${id}`,
      color: 'blue',
      lines: Array.from({ length: count / 3 }, (_, i) => ({
        text: `Charge ${g}-${i}`,
        description: '3 nodes',
        formula: '',
        cu: 100 + i * 50 + g * 20,
        color: 'blue',
      })),
    }),
  ),
  totalCosts: { CU: 1, CC: 1 },
  conversionRate: 1,
});

const heightFor = (count: number, dense: boolean) => {
  const graph = buildCostFlow(input(count), 'full', dense);
  return layoutSankey(graph, layoutOptions(graph, 'full', 1000, dense)).height;
};

describe('dialog chart layout', () => {
  test('12 charges fit a laptop dialog without scaling below the minimum', () => {
    const dense = heightFor(12, true);
    expect(dense).toBeLessThan(640);
    // Roughly what a 800 px high window leaves for the chart.
    expect(dense * MIN_SCALE).toBeLessThan(560);
  });

  test('is much shorter than the roomy layout used inline', () => {
    expect(heightFor(12, true)).toBeLessThan(heightFor(12, false) * 0.75);
  });

  test('grows with the number of charges', () => {
    expect(heightFor(6, true)).toBeLessThan(heightFor(12, true));
  });
});
