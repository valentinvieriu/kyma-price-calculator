import { createStore } from 'jotai';
import { describe, expect, test } from 'vite-plus/test';
import { applyConversionRateState } from '../additionalConfig/applyConversionRateState';
import { selectedScenarioAtom } from '../scenarioState';
import { baseMachineSetupState } from '../nodes/machineSetupState';
import {
  buildCostFlow,
  compactCostFlowAtom,
  CostFlowInput,
  costFlowTotalsAtom,
  describeCostFlow,
  fullCostFlowAtom,
} from './costFlow';
import { poolStep } from './costLines';
import { BASE_STEP } from './categoryColors';

// The worked example from docs/pricing-explained.md ("Sam's team").
const sam: CostFlowInput = {
  groups: [
    {
      id: 'nodes-cost',
      header: 'Worker node pools',
      color: 'blue',
      lines: [
        {
          text: 'Base pool',
          description: '3 nodes',
          formula: '',
          cu: 777.6,
          color: 'blue',
        },
      ],
    },
    {
      id: 'storage-cost',
      header: 'Storage',
      color: 'orange',
      lines: [
        {
          text: 'Persistent Volumes',
          description: '96 GiB',
          formula: '',
          cu: 28.8,
          color: 'blue',
        },
        {
          text: 'Shared File Storage (NFS)',
          shortText: 'Shared Files (NFS)',
          description: '40 GiB',
          formula: '',
          cu: 86.4,
          color: 'blue',
        },
        {
          text: 'Volume Snapshots',
          description: '33 GiB',
          formula: '',
          cu: 28.8,
          color: 'blue',
        },
        {
          text: 'Extra Node Disk',
          description: 'pools',
          formula: '',
          cu: 43.2,
          color: 'blue',
        },
      ],
    },
    {
      id: 'additional-cost',
      header: 'Additional services',
      color: 'green',
      lines: [
        {
          text: 'Redis',
          description: 'S1 · 182 GiB',
          formula: '',
          cu: 81.9,
          color: 'blue',
        },
      ],
    },
  ],
  totalCosts: { CU: 1046.7, CC: 837.36 },
  conversionRate: 0.8,
};

const flowInto = (graph: ReturnType<typeof buildCostFlow>, target: string) =>
  graph.links
    .filter((link) => link.target === target)
    .reduce((sum, { value }) => sum + value, 0);

describe('buildCostFlow', () => {
  test('compact: every charge flows into its category only', () => {
    const graph = buildCostFlow(sam, 'compact');
    expect(Math.max(...graph.nodes.map(({ column }) => column))).toBe(1);
    expect(flowInto(graph, 'storage-cost')).toBeCloseTo(187.2);
    expect(
      graph.nodes.find(({ id }) => id === 'storage-cost/1')?.caption,
    ).toEqual(['Shared Files (NFS)', '69 EUR']);
    expect(
      graph.nodes.find(({ id }) => id === 'storage-cost')?.caption,
    ).toEqual(['Storage', '150 EUR · 18 %']);
  });

  test('compact: at a rate of 1 the captions stay in Capacity Units', () => {
    const graph = buildCostFlow({ ...sam, conversionRate: 1 }, 'compact');
    expect(
      graph.nodes.find(({ id }) => id === 'storage-cost/1')?.caption,
    ).toEqual(['Shared Files (NFS)', '86 CU']);
  });

  test('the summary keeps each charge price and the category share, price and CU', () => {
    const graph = buildCostFlow(sam, 'compact', true);
    expect(
      graph.nodes.find(({ id }) => id === 'storage-cost/1')?.caption,
    ).toEqual(['Shared Files (NFS)', '69 EUR']);
    expect(
      graph.nodes.find(({ id }) => id === 'storage-cost')?.caption,
    ).toEqual(['Storage · 18 %', '150 EUR', '187 CU']);
  });

  test('precision changes captions without changing the rate or band widths', () => {
    const full = buildCostFlow({ ...sam, precision: 'full' }, 'full');
    const rounded = buildCostFlow({ ...sam, precision: '10' }, 'full');
    expect(rounded.links).toEqual(full.links);
    expect(full.nodes.find(({ id }) => id === 'pay')?.caption).toEqual([
      'You pay',
      '837,36 EUR',
      'at 0,80 EUR per CU',
    ]);
    expect(rounded.nodes.find(({ id }) => id === 'pay')?.caption).toEqual([
      'You pay',
      '840 EUR',
      'at 0,80 EUR per CU',
    ]);
  });

  test('full: categories add up to the CU total', () => {
    const graph = buildCostFlow(sam, 'full');
    expect(flowInto(graph, 'nodes-cost')).toBeCloseTo(777.6);
    expect(flowInto(graph, 'additional-cost')).toBeCloseTo(81.9);
    expect(flowInto(graph, 'total')).toBeCloseTo(1046.7);
  });

  test('full: every CU reaches the final amount even at 0.80 EUR per CU', () => {
    const graph = buildCostFlow(sam, 'full');
    expect(
      graph.links.filter(({ source }) => source === 'total'),
    ).toMatchObject([{ target: 'pay', value: sam.totalCosts.CU }]);
    expect(graph.nodes.filter(({ column }) => column === 3)).toMatchObject([
      { id: 'pay' },
    ]);
  });

  test('full: a higher price changes the amount without changing the flow', () => {
    const graph = buildCostFlow(
      { ...sam, totalCosts: { CU: 1046.7, CC: 1256.04 }, conversionRate: 1.2 },
      'full',
    );
    expect(graph.links).toEqual(buildCostFlow(sam, 'full').links);
    expect(flowInto(graph, 'pay')).toBeCloseTo(1046.7);
    expect(graph.nodes.find(({ id }) => id === 'pay')?.caption[1]).toBe(
      '1.256 EUR',
    );
  });
});

describe('buildCostFlow at exactly 1 per CU', () => {
  test('full: ends at the total, which already is what you pay', () => {
    const graph = buildCostFlow(
      { ...sam, totalCosts: { CU: 1046.7, CC: 1046.7 }, conversionRate: 1 },
      'full',
    );
    const ids = graph.nodes.map(({ id }) => id);
    expect(ids).toContain('total');
    expect(ids).not.toContain('pay');
    expect(flowInto(graph, 'total')).toBeCloseTo(1046.7);
  });
});

describe('poolStep', () => {
  test('is the plain colour for a single item and spreads darkest first', () => {
    expect(poolStep(0, 1)).toBe(BASE_STEP);
    expect(poolStep(0, 3)).toBe(1);
    expect(poolStep(1, 3)).toBe(3);
    expect(poolStep(2, 3)).toBe(4);
    expect(poolStep(0, 2)).toBeLessThan(poolStep(1, 2));
  });
});

describe('buildCostFlow dense', () => {
  test('full: two caption lines per charge', () => {
    const graph = buildCostFlow(sam, 'full', true);
    const charges = graph.nodes.filter(({ column }) => column === 0);
    expect(charges.every(({ caption }) => caption.length === 2)).toBe(true);
    expect(charges[0].caption[1]).toBe('3 nodes · 622 EUR · 778 CU');
  });
});

describe('describeCostFlow', () => {
  const captions = [
    ['Base pool', '3 nodes · 778 CU'],
    ['Redis', '82 CU'],
  ];

  test('lists the charges and the total', () => {
    expect(
      describeCostFlow(captions, {
        totalCU: 859.5,
        totalCC: 859.5,
        showPaid: false,
      }),
    ).toBe('Cost flow: Base pool 3 nodes · 778 CU, Redis 82 CU. Total 860 CU.');
  });

  test('adds what you pay at a price other than 1 per CU', () => {
    expect(
      describeCostFlow(captions, {
        totalCU: 859.5,
        totalCC: 687.6,
        showPaid: true,
      }),
    ).toBe(
      'Cost flow: Base pool 3 nodes · 778 CU, Redis 82 CU. Total 860 CU, you pay 688 EUR.',
    );
  });
});

describe('cost flow atoms', () => {
  test('build the compact and full graphs of the inspected scenario', () => {
    const store = createStore();
    store.set(baseMachineSetupState, {
      ...store.get(baseMachineSetupState),
      maxAutoscaler: 20,
    });
    store.set(selectedScenarioAtom, 'min');
    const compact = store.get(compactCostFlowAtom);
    expect(compact.nodes.some(({ id }) => id === 'total')).toBe(false);
    expect(flowInto(compact, 'nodes-cost')).toBeCloseTo(777.6);

    const full = store.get(fullCostFlowAtom);
    expect(flowInto(full, 'total')).toBeCloseTo(777.6);
    // At 1 per CU the total already is what you pay: no stage for it.
    expect(full.nodes.some(({ id }) => id === 'pay')).toBe(false);

    store.set(selectedScenarioAtom, 'max');
    expect(flowInto(store.get(fullCostFlowAtom), 'total')).toBeCloseTo(5184);
  });

  test('report the totals and whether the price differs from 1 per CU', () => {
    const store = createStore();
    store.set(selectedScenarioAtom, 'min');
    expect(store.get(costFlowTotalsAtom)).toMatchObject({
      totalCU: expect.closeTo(777.6, 6),
      showPaid: false,
    });
    store.set(applyConversionRateState, 0.5);
    const totals = store.get(costFlowTotalsAtom);
    expect(totals.showPaid).toBe(true);
    expect(totals.totalCC).toBeCloseTo(388.8, 6);
  });
});
