import { atom } from 'jotai';
import type { TotalCosts } from '../../calculatorFunctions/totalCosts/calculateTotalCosts';
import {
  type CostPrecision,
  formatCU,
  formatCurrency,
  formatPercent,
} from '../../utils/format';
import { applyConversionRateState } from '../additionalConfig/applyConversionRateState';
import { activeScenarioCategoriesAtom } from '../scenarioState';
import { costPrecisionAtom } from '../displaySettings';
import { costLineGroupsAtom, type CostLineGroup } from './costLines';
import type {
  SankeyGraph,
  SankeyLinkInput,
  SankeyNodeInput,
} from '../../components/Summary/sankeyLayout';

export const TOTAL_COLOR = 'var(--kpc-cost-total)';
export const PAY_COLOR = 'var(--kpc-cost-pay)';
export const DISCOUNT_COLOR = 'var(--kpc-cost-discount)';
// The bands into those nodes: a lighter step of the same palette hue.
const PAY_LINK_COLOR = 'var(--kpc-cost-pay-link)';
const DISCOUNT_LINK_COLOR = 'var(--kpc-cost-discount-link)';

export interface CostFlowInput {
  groups: CostLineGroup[];
  totalCosts: TotalCosts;
  conversionRate: number;
  precision?: CostPrecision;
}

const SUMMARY_LABELS = {
  'nodes-cost': 'Node Pools',
  'storage-cost': 'Storage',
  'additional-cost': 'Services',
};

// Compact: each charge flowing into its category, sized for the summary card;
// the category captions carry their value and share of the total.
// Full: continues into the CU total and splits it into what you pay and the
// discount from a price per CU below 1, like docs/pricing-explained.md. At
// exactly 1 the total already is what you pay, so that stage is left out.
export function buildCostFlow(
  { groups, totalCosts, conversionRate, precision }: CostFlowInput,
  detail: 'compact' | 'full',
  // Shorter captions for the Advanced card and its dialog.
  dense = false,
): SankeyGraph {
  const full = detail === 'full';
  const summary = !full && dense;
  const nodes: SankeyNodeInput[] = [];
  const links: SankeyLinkInput[] = [];
  const sumCU = (lines: CostLineGroup['lines']) =>
    lines.reduce((total, { cu }) => total + cu, 0);
  const units = (cu: number) => formatCU(cu, precision);
  // The card replaces the rows, so it keeps the price even at 1 per CU.
  const amount = (cu: number) =>
    !summary && conversionRate === 1
      ? units(cu)
      : formatCurrency(cu * conversionRate, precision);
  const money = (cu: number) =>
    conversionRate === 1 ? units(cu) : `${amount(cu)} · ${units(cu)}`;
  const totalCU = groups.reduce((total, { lines }) => total + sumCU(lines), 0);

  function categoryCaption({ id, header }: CostLineGroup, cu: number) {
    if (full)
      return conversionRate === 1
        ? [header, units(cu)]
        : [header, amount(cu), units(cu)];
    const share = formatPercent(totalCU > 0 ? cu / totalCU : 0);
    return summary
      ? [`${SUMMARY_LABELS[id]} · ${share}`, amount(cu), units(cu)]
      : [header, `${amount(cu)} · ${share}`];
  }

  groups.forEach((group) => {
    const { id, color, linkColor, lines } = group;
    const categoryCU = sumCU(lines);
    nodes.push({
      id,
      column: 1,
      caption: categoryCaption(group, categoryCU),
      color,
      group: summary ? id : undefined,
    });
    lines.forEach(
      (
        {
          text,
          shortText,
          description,
          cu,
          color: lineColor,
          linkColor: lineLink,
          scaleOut,
        },
        index,
      ) => {
        const lineId = `${id}/${index}`;
        nodes.push({
          id: lineId,
          column: 0,
          caption: full
            ? // Three short lines: a long machine description and the amounts
              // on one line would need more room than the left margin has.
              // Dense: the description and the amounts share the second line.
              dense
              ? [text, `${description} · ${money(cu)}`]
              : [text, description, money(cu)]
            : [shortText ?? text, amount(cu)],
          color: lineColor,
          group: id,
          variant: scaleOut ? 'scale-out' : undefined,
        });
        links.push({ source: lineId, target: id, value: cu, color: lineLink });
      },
    );
    if (full)
      links.push({
        source: id,
        target: 'total',
        value: categoryCU,
        color: linkColor,
      });
  });

  if (!full) return { nodes, links };

  const { CU, CC } = totalCosts;
  if (conversionRate === 1) {
    nodes.push({
      id: 'total',
      column: 2,
      caption: ['Total', units(CU)],
      color: TOTAL_COLOR,
    });
    return { nodes, links };
  }
  const discounted = conversionRate < 1;
  nodes.push(
    {
      id: 'total',
      column: 2,
      caption: ['Total usage', units(CU)],
      color: TOTAL_COLOR,
    },
    {
      id: 'pay',
      column: 3,
      caption: [
        'You pay',
        formatCurrency(CC, precision),
        `at ${formatCurrency(conversionRate, 'full')} per CU`,
      ],
      color: PAY_COLOR,
    },
  );
  // A price per CU above 1 can't be shown as a split of the CU total, so the
  // whole total flows into what you pay and the caption carries the price.
  links.push({
    source: 'total',
    target: 'pay',
    value: discounted ? CC : CU,
    color: PAY_LINK_COLOR,
  });
  if (discounted) {
    nodes.push({
      id: 'discount',
      column: 3,
      caption: ['Discount', formatCurrency(CU - CC, precision)],
      color: DISCOUNT_COLOR,
    });
    links.push({
      source: 'total',
      target: 'discount',
      value: CU - CC,
      color: DISCOUNT_LINK_COLOR,
    });
  }

  return { nodes, links };
}

export interface CostFlowTotals {
  totalCU: number;
  totalCC: number;
  precision?: CostPrecision;
  // The flow is in CU; at a price other than 1 per CU the amount paid differs.
  showPaid: boolean;
}

// Screen reader text for the diagram: the charges, the total and what you pay.
export function describeCostFlow(
  chargeCaptions: string[][],
  { totalCU, totalCC, showPaid, precision }: CostFlowTotals,
) {
  return `Cost flow: ${chargeCaptions
    .map((caption) => caption.join(' '))
    .join(', ')}. Total ${formatCU(totalCU, precision)}${
    showPaid ? `, you pay ${formatCurrency(totalCC, precision)}` : ''
  }.`;
}

const costFlowInputAtom = atom<CostFlowInput>((get) => ({
  precision: get(costPrecisionAtom),
  groups: get(costLineGroupsAtom),
  totalCosts: get(activeScenarioCategoriesAtom).totalCosts,
  conversionRate: get(applyConversionRateState),
}));
costFlowInputAtom.debugLabel = 'costFlowInputAtom';

// One graph per level of detail, of the inspected scenario.
export const compactCostFlowAtom = atom<SankeyGraph>((get) =>
  buildCostFlow(get(costFlowInputAtom), 'compact'),
);
compactCostFlowAtom.debugLabel = 'compactCostFlowAtom';

export const summaryCostFlowAtom = atom<SankeyGraph>((get) =>
  buildCostFlow(get(costFlowInputAtom), 'compact', true),
);
summaryCostFlowAtom.debugLabel = 'summaryCostFlowAtom';

export const fullCostFlowAtom = atom<SankeyGraph>((get) =>
  buildCostFlow(get(costFlowInputAtom), 'full'),
);
fullCostFlowAtom.debugLabel = 'fullCostFlowAtom';

// The full graph with two caption lines per charge, for the dialog.
export const denseCostFlowAtom = atom<SankeyGraph>((get) =>
  buildCostFlow(get(costFlowInputAtom), 'full', true),
);
denseCostFlowAtom.debugLabel = 'denseCostFlowAtom';

export const costFlowTotals = ({
  totalCosts,
  conversionRate,
  precision,
}: CostFlowInput): CostFlowTotals => ({
  totalCU: totalCosts.CU,
  totalCC: totalCosts.CC,
  precision,
  showPaid: conversionRate !== 1,
});

export const costFlowTotalsAtom = atom<CostFlowTotals>((get) =>
  costFlowTotals(get(costFlowInputAtom)),
);
costFlowTotalsAtom.debugLabel = 'costFlowTotalsAtom';
