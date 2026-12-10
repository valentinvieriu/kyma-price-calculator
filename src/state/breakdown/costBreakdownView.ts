import { atom } from 'jotai';
import { canScaleAtom, type CostScenario } from '../costState';
import { effectiveScenarioAtom } from '../scenarioState';
import { costCategoriesAtom, type CostCategory } from './costCategories';
import {
  costLineGroupsAtom,
  type CostLine,
  type CostLineGroup,
} from './costLines';

const TITLES: Record<CostScenario, string> = {
  min: 'Breakdown of the minimum',
  estimated: 'Breakdown of the estimate',
  max: 'Breakdown of the maximum',
};

export interface BreakdownGroup {
  id: CostLineGroup['id'];
  header: string;
  color: string;
  categoryCU: number;
  // Of the total, 0..1.
  share: number;
  lines: CostLine[];
}

export interface BreakdownLegendItem {
  id: CostCategory['id'];
  label: string;
  cu: number;
  // Of the total, 0..1.
  share: number;
  // Cost with every pool at its minimum and maximum; null when it does not
  // depend on the autoscaler.
  scaling: { minCu: number; maxCu: number } | null;
}

export interface CostBreakdownView {
  title: string;
  total: number;
  // Groups that have at least one line.
  groups: BreakdownGroup[];
  legend: BreakdownLegendItem[];
}

export function buildCostBreakdownView(
  categories: CostCategory[],
  lineGroups: CostLineGroup[],
  scenario: CostScenario,
  canScale: boolean,
): CostBreakdownView {
  const total = categories.reduce((sum, { cu }) => sum + cu, 0);
  const share = (cu: number) => (total > 0 ? cu / total : 0);
  return {
    title: canScale ? TITLES[scenario] : 'Cost breakdown',
    total,
    groups: lineGroups
      .filter(({ lines }) => lines.length > 0)
      .map(({ id, header, color, lines }) => {
        const categoryCU = lines.reduce((sum, { cu }) => sum + cu, 0);
        return {
          id,
          header,
          color,
          categoryCU,
          share: share(categoryCU),
          lines,
        };
      }),
    legend: categories.map(({ id, label, cu, minCu, maxCu }) => ({
      id,
      label,
      cu,
      share: share(cu),
      scaling: maxCu > minCu ? { minCu, maxCu } : null,
    })),
  };
}

export const costBreakdownViewAtom = atom<CostBreakdownView>((get) =>
  buildCostBreakdownView(
    get(costCategoriesAtom),
    get(costLineGroupsAtom),
    get(effectiveScenarioAtom),
    get(canScaleAtom),
  ),
);
costBreakdownViewAtom.debugLabel = 'costBreakdownViewAtom';
