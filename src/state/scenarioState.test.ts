import { createStore } from 'jotai';
import { beforeEach, describe, expect, test } from 'vite-plus/test';
import {
  additionalMachineSetupState,
  baseMachineSetupState,
  createMachineSetup,
} from './nodes/machineSetupState';
import { clusterSizeAtom } from './costState';
import {
  activeClusterSizeAtom,
  activeNodeVolumeAtom,
  activeScenarioCategoriesAtom,
  effectiveScenarioAtom,
  selectedScenarioAtom,
} from './scenarioState';
import { costLineGroupsAtom } from './breakdown/costLines';
import { costCategoriesAtom } from './breakdown/costCategories';

let store: ReturnType<typeof createStore>;

beforeEach(() => {
  store = createStore();
  // The tests below describe a pool with daily peaks (12 % at maximum), not
  // the steady default.
  store.set(baseMachineSetupState, {
    ...store.get(baseMachineSetupState),
    maxAutoscaler: 20,
    loadPercent: 12,
  });
});

describe('scenario state', () => {
  test('a pool that scales to zero contributes only active scale-out charges', () => {
    store.set(additionalMachineSetupState, [
      {
        ...createMachineSetup('worker', 0, 4),
        haZones: false,
        additionalVolumeGib: 32,
        loadPercent: 25,
      },
    ]);
    store.set(selectedScenarioAtom, 'min');
    const [nodes, storage] = store.get(costLineGroupsAtom);
    expect(nodes.lines.map(({ text }) => text)).toEqual(['Base Pool']);
    expect(storage.lines).toHaveLength(0);
    store.set(selectedScenarioAtom, 'estimated');
    const [active, disk] = store.get(costLineGroupsAtom);
    const worker = active.lines.filter(({ text }) =>
      text.startsWith('Additional Pool'),
    );
    expect(worker).toMatchObject([
      { text: 'Additional Pool 1 Scale-Out', scaleOut: true },
    ]);
    expect(worker[0].cu).toBeCloseTo(259.2);
    expect(disk.lines[0].cu).toBeCloseTo(14.4);
  });

  test('switches summary totals, categories and breakdown lines between min, estimated and max', () => {
    expect(store.get(effectiveScenarioAtom)).toBe('estimated');
    expect(store.get(activeScenarioCategoriesAtom).totalCosts.CU).toBeCloseTo(
      1306.368,
      6,
    );

    // Inspect minimum: scale-out lines disappear
    store.set(selectedScenarioAtom, 'min');
    expect(store.get(activeScenarioCategoriesAtom).totalCosts.CU).toBeCloseTo(
      777.6,
      6,
    );
    expect(store.get(costCategoriesAtom)[0].cu).toBeCloseTo(777.6, 6);
    expect(store.get(costLineGroupsAtom)[0].lines).toHaveLength(1);

    // Inspect maximum: full 17-node scale-out shown
    store.set(selectedScenarioAtom, 'max');
    expect(store.get(activeScenarioCategoriesAtom).totalCosts.CU).toBeCloseTo(
      5184,
      6,
    );
    const maxNodeLines = store.get(costLineGroupsAtom)[0].lines;
    expect(maxNodeLines).toHaveLength(2);
    expect(maxNodeLines[1].shortText).toBe('Base Pool Scale-Out');
  });

  test('falls back to estimated when all pools are switched to fixed size', () => {
    store.set(selectedScenarioAtom, 'max');
    store.set(baseMachineSetupState, {
      ...store.get(baseMachineSetupState),
      maxAutoscaler: 3,
    });

    expect(store.get(effectiveScenarioAtom)).toBe('estimated');
    expect(store.get(activeScenarioCategoriesAtom).totalCosts.CU).toBeCloseTo(
      777.6,
      6,
    );
  });

  test('uses consistent two-decimal scale-out precision in estimated breakdown', () => {
    const estimatedNodeLines = store.get(costLineGroupsAtom)[0].lines;
    expect(estimatedNodeLines[1].description).toBe('+2,04 nodes on average');
  });
});

describe('active scenario sizes', () => {
  test('cluster node counts and extra disk follow the selected scenario', () => {
    const base = store.get(baseMachineSetupState);
    store.set(baseMachineSetupState, { ...base, additionalVolumeGib: 10 });

    const sizes = store.get(clusterSizeAtom);
    expect(sizes.min.nodes).toBe(3);
    expect(sizes.max.nodes).toBe(20);
    expect(sizes.estimated.nodes).toBeCloseTo(3 + 17 * 0.12, 6);

    store.set(selectedScenarioAtom, 'max');
    expect(store.get(activeClusterSizeAtom).extraDiskGib).toBe(200);

    store.set(selectedScenarioAtom, 'min');
    expect(store.get(activeClusterSizeAtom).extraDiskGib).toBe(30);
    expect(store.get(activeNodeVolumeAtom)).toBeGreaterThan(0);
  });
});
