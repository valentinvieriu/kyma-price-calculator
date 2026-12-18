import { atom } from 'jotai';
import {
  canScaleAtom,
  costRangeAtom,
  poolCostsAtom,
  type CostRange,
  type CostScenario,
} from '../costState';
import { poolsLoadLabel } from '../nodes/loadProfiles';
import { effectiveScenarioAtom } from '../scenarioState';
import { costPrecisionAtom } from '../displaySettings';
import {
  type CostPrecision,
  formatCurrency,
  formatNumber,
} from '../../utils/format';

export interface ScenarioOption {
  key: CostScenario;
  // DOM id of the option.
  id: string;
  label: string;
  value: string;
  // A third line, only where it tells something the hero does not.
  detail?: string;
}

export interface CostRangeView {
  canScale: boolean;
  loadLabel: string;
  scenario: CostScenario;
  options: ScenarioOption[];
  // Fractions of the maximum cost, 0..1.
  minWidth: number;
  // What the active scenario adds to the minimum; 0 at the minimum.
  scaleOutWidth: number;
  // Where the active scenario sits on the track.
  markerPosition: number;
}

// Max over min, or 1 when there is no minimum cost to compare to.
export const rangeFactor = (range: CostRange) =>
  range.min.CC > 0 ? range.max.CC / range.min.CC : 1;

export function buildScenarioOptions(
  range: CostRange,
  precision?: CostPrecision,
): ScenarioOption[] {
  const { min, estimated, max } = range;
  return [
    {
      key: 'min',
      id: 'cost-range-min',
      label: 'Minimum',
      value: formatCurrency(min.CC, precision),
    },
    {
      key: 'estimated',
      id: 'cost-range-estimated',
      label: 'Estimated',
      value: formatCurrency(estimated.CC, precision),
    },
    {
      key: 'max',
      id: 'cost-range-max',
      label: 'Maximum',
      value: formatCurrency(max.CC, precision),
      detail: `${formatNumber(rangeFactor(range), 1)}× minimum`,
    },
  ];
}

export function buildCostRangeView(
  range: CostRange,
  scenario: CostScenario,
  canScale: boolean,
  loadLabel: string,
  precision?: CostPrecision,
): CostRangeView {
  const fraction = (cc: number) => (range.max.CC > 0 ? cc / range.max.CC : 0);
  const activeCost = range[scenario].CC;
  return {
    canScale,
    loadLabel,
    scenario,
    options: buildScenarioOptions(range, precision),
    minWidth: fraction(range.min.CC),
    scaleOutWidth: fraction(Math.max(0, activeCost - range.min.CC)),
    markerPosition: fraction(activeCost),
  };
}

export const costRangeViewAtom = atom<CostRangeView>((get) =>
  buildCostRangeView(
    get(costRangeAtom),
    get(effectiveScenarioAtom),
    get(canScaleAtom),
    poolsLoadLabel(get(poolCostsAtom).map(({ machine }) => machine)),
    get(costPrecisionAtom),
  ),
);
costRangeViewAtom.debugLabel = 'costRangeViewAtom';
