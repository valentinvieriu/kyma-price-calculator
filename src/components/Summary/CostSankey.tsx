import { CSSProperties, useId, useMemo, useState } from 'react';
import { useAtomValue } from 'jotai';
import { formatCU, formatCurrency } from '../../utils/format';
import useWidth from '../common/useWidth';
import {
  buildCostFlow,
  CostFlowInput,
  compactCostFlowAtom,
  costFlowTotals,
  costFlowTotalsAtom,
  describeCostFlow,
  denseCostFlowAtom,
  fullCostFlowAtom,
  summaryCostFlowAtom,
} from '../../state/breakdown/costFlow';
import {
  layoutSankey,
  SankeyGraph,
  SankeyLayoutOptions,
  SankeyNode,
} from './sankeyLayout';
import './CostSankey.css';

type Detail = 'compact' | 'full';

const LINE_HEIGHT = { compact: 14, full: 18 };
const FONT_SIZE = { compact: 12, full: 14 };
// Average glyph width relative to the font size, for digits and lowercase.
const GLYPH_WIDTH = 0.55;
const LABEL_GAP = 8;
// Between the last category caption, the rule and the total below it.
const TOTAL_GAP = 6;

// Every colour is a chart palette token (see categoryColors.ts); the links
// are drawn semi-transparent in CSS.
const fillStyle = (color: string) =>
  ({ '--sankey-color': color }) as CSSProperties;

// Room for the outer captions, estimated from their longest line so long pool
// descriptions are not cut off, but never more than a share of the width.
function captionMargin(
  graph: SankeyGraph,
  column: number,
  detail: Detail,
  maxShare: number,
  width: number,
) {
  const longest = Math.max(
    0,
    ...graph.nodes
      .filter((node) => node.column === column)
      .flatMap(({ caption }) => caption.map((line) => line.length)),
  );
  const needed = longest * FONT_SIZE[detail] * GLYPH_WIDTH + LABEL_GAP * 2;
  return Math.round(Math.min(needed, width * maxShare));
}

// The smallest share of its natural size the chart is scaled to; below that
// its container scrolls.
export const MIN_SCALE = 0.8;

export function layoutOptions(
  graph: SankeyGraph,
  detail: Detail,
  width: number,
  dense = false,
): SankeyLayoutOptions {
  const lastColumn = Math.max(0, ...graph.nodes.map(({ column }) => column));
  const margins = (left: number, right: number) => ({
    marginLeft: captionMargin(graph, 0, detail, left, width),
    marginRight: captionMargin(graph, lastColumn, detail, right, width),
  });
  if (detail === 'compact' && dense) {
    // Reserve room for the longest charge, the bands and a category with
    // three caption lines, even in the narrow desktop card.
    return {
      width: Math.max(width, 288),
      valueHeight: 100,
      nodeWidth: 8,
      nodePadding: 32,
      groupPadding: 16,
      marginLeft: 124,
      marginRight: 120,
    };
  }
  return detail === 'compact'
    ? {
        width,
        valueHeight: 150,
        nodeWidth: 8,
        // Two caption lines of 14 px plus a little air.
        nodePadding: 32,
        groupPadding: 12,
        ...margins(0.5, 0.42),
      }
    : dense
      ? {
          width,
          valueHeight: 200,
          nodeWidth: 12,
          // Two caption lines of 18 px plus air.
          nodePadding: 38,
          groupPadding: 8,
          ...margins(0.4, 0.22),
        }
      : {
          width,
          valueHeight: 300,
          nodeWidth: 12,
          // Three caption lines of 17 px plus air.
          nodePadding: 56,
          groupPadding: 20,
          ...margins(0.38, 0.22),
        };
}

function NodeLabel({
  node,
  columns,
  lineHeight,
  plateId,
}: {
  node: SankeyNode;
  columns: number;
  lineHeight: number;
  // The backing plate of captions that sit on a band.
  plateId: string;
}) {
  const first = node.column === 0;
  const x = first ? node.x0 - LABEL_GAP : node.x1 + LABEL_GAP;
  const middle = node.column > 0 && node.column < columns - 1;
  // A caption taller than its node would be crossed by the band, so it goes
  // above the node instead.
  const above = middle && node.y1 - node.y0 < node.caption.length * lineHeight;
  const top = above
    ? node.y0 -
      LABEL_GAP / 2 -
      lineHeight / 2 -
      (node.caption.length - 1) * lineHeight
    : (node.y0 + node.y1) / 2 - ((node.caption.length - 1) * lineHeight) / 2;
  return (
    <text
      className={`cost-sankey-label${middle ? ' cost-sankey-label--over' : ''}`}
      x={x}
      y={top}
      textAnchor={first ? 'end' : 'start'}
      dominantBaseline="middle"
      filter={middle ? `url(#${plateId})` : undefined}
    >
      {node.caption.map((line, index) => (
        <tspan
          key={index}
          x={x}
          dy={index === 0 ? 0 : lineHeight}
          className={index === 0 ? 'cost-sankey-name' : undefined}
        >
          {line}
        </tspan>
      ))}
    </text>
  );
}

// Bottom of a node's caption, which is centred on the node.
const captionBottom = (node: SankeyNode, lineHeight: number) =>
  (node.y0 + node.y1) / 2 + (node.caption.length * lineHeight) / 2;

// The compact flow has no room for a total column, so the categories are
// summed up below their captions, like a column of figures. The flow is in CU;
// at a price other than 1 per CU the amount paid follows.
function TotalLine({
  categories,
  y,
  width,
  lineHeight,
  totalCU,
  paid,
}: {
  categories: SankeyNode[];
  y: number;
  width: number;
  lineHeight: number;
  totalCU: number;
  paid?: number;
}) {
  const x = categories[0].x1 + LABEL_GAP;
  return (
    <g className="cost-sankey-total" aria-hidden="true">
      <line x1={categories[0].x0} x2={width} y1={y} y2={y} />
      <text
        className="cost-sankey-label"
        x={x}
        y={y + TOTAL_GAP + lineHeight / 2}
        dominantBaseline="middle"
      >
        <tspan x={x} className="cost-sankey-name">
          Total
        </tspan>
        <tspan x={x} dy={lineHeight} className="cost-sankey-name">
          {formatCU(totalCU)}
        </tspan>
        {paid !== undefined && (
          <tspan x={x} dy={lineHeight}>
            You pay {formatCurrency(paid)}
          </tspan>
        )}
      </text>
    </g>
  );
}

// Where the cost comes from: each charge as a band whose width is its share
// of the total, flowing into its category (and in full detail on to the total
// and what you pay).
export default function CostSankey({
  detail,
  dense = false,
  input,
}: {
  detail: Detail;
  // Draw this flow instead of the estimate's, e.g. a bill's.
  input?: CostFlowInput;
  // Fit the summary card or dialog.
  dense?: boolean;
}) {
  const estimateGraph = useAtomValue(
    detail === 'compact'
      ? dense
        ? summaryCostFlowAtom
        : compactCostFlowAtom
      : dense
        ? denseCostFlowAtom
        : fullCostFlowAtom,
  );
  const estimateTotals = useAtomValue(costFlowTotalsAtom);
  const graph = useMemo(
    () => (input ? buildCostFlow(input, detail, dense) : estimateGraph),
    [input, detail, dense, estimateGraph],
  );
  const totals = input ? costFlowTotals(input) : estimateTotals;
  const hatchId = `cost-sankey-hatch${useId().replace(/:/g, '')}`;
  const plateId = `cost-sankey-plate${useId().replace(/:/g, '')}`;
  const [ref, width] = useWidth(detail === 'compact' ? 360 : 900);
  const [active, setActive] = useState<string | null>(null);

  const layout = useMemo(
    () => layoutSankey(graph, layoutOptions(graph, detail, width, dense)),
    [graph, detail, width, dense],
  );

  // Captions are centred on their node and can reach past the drawing.
  const lineHeight = LINE_HEIGHT[detail];
  const inset = detail === 'compact' && dense ? 1.5 * lineHeight : lineHeight;
  const categories = layout.nodes.filter(
    ({ column }) => column === layout.columns - 1,
  );
  // The summary already shows the scenario total above the chart.
  const showTotal = detail === 'compact' && !dense && categories.length > 0;
  const { totalCU, totalCC, showPaid } = totals;
  const totalLines = showPaid ? 3 : 2;
  const totalY = showTotal
    ? Math.max(
        ...categories.map((node) =>
          Math.max(node.y1, captionBottom(node, lineHeight)),
        ),
      ) + TOTAL_GAP
    : 0;
  // The last caption can reach below the last node: the container clips it.
  const captionsBottom = Math.max(
    layout.height,
    ...layout.nodes.map((node) => captionBottom(node, lineHeight)),
  );
  const bottom = showTotal
    ? Math.max(
        captionsBottom,
        totalY + TOTAL_GAP + totalLines * lineHeight - inset,
      )
    : captionsBottom;
  const height = bottom + 2 * inset;

  const charges = layout.nodes.filter(({ column }) => column === 0);
  const description = describeCostFlow(
    charges.map(({ caption }) => caption),
    totals,
  );

  const isLit = (source: string, target: string, key: string) =>
    active === null || active === key || active === source || active === target;

  return (
    <div ref={ref} className={`cost-sankey cost-sankey--${detail}`}>
      {layout.nodes.length === 0 ? (
        <p className="cost-sankey-empty">No costs to show.</p>
      ) : (
        <svg
          role="img"
          aria-label={description}
          width={layout.width}
          height={height}
          style={dense ? { minHeight: height * MIN_SCALE } : undefined}
          viewBox={`0 ${-inset} ${layout.width} ${height}`}
          onMouseLeave={() => setActive(null)}
        >
          <defs>
            {/* Stripes over the colour mark cost that depends on load. */}
            <pattern
              id={hatchId}
              width="6"
              height="6"
              patternUnits="userSpaceOnUse"
              patternTransform="rotate(45)"
            >
              <rect width="2" height="6" className="cost-sankey-hatch" />
            </pattern>
            {/* A light plate behind captions on a band: it reads better on
                dark bands than an outline around the letters does. */}
            <filter id={plateId} x="-4%" y="-8%" width="108%" height="116%">
              <feFlood className="cost-sankey-plate" result="plate" />
              <feMerge>
                <feMergeNode in="plate" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>
          <g className="cost-sankey-links">
            {layout.links.map(
              ({ source, target, path, color, value, variant }) => {
                const key = `${source}->${target}`;
                const lit = isLit(source, target, key);
                return (
                  <g key={key} onMouseEnter={() => setActive(key)}>
                    <path
                      d={path}
                      style={fillStyle(color)}
                      className={lit ? undefined : 'cost-sankey-dim'}
                    >
                      <title>{formatCU(value)}</title>
                    </path>
                    {variant === 'scale-out' && lit && (
                      <path
                        d={path}
                        fill={`url(#${hatchId})`}
                        className="cost-sankey-overlay"
                      />
                    )}
                  </g>
                );
              },
            )}
          </g>
          <g className="cost-sankey-nodes">
            {layout.nodes.map((node) => (
              <g key={node.id} onMouseEnter={() => setActive(node.id)}>
                <rect
                  x={node.x0}
                  y={node.y0}
                  width={node.x1 - node.x0}
                  height={node.y1 - node.y0}
                  rx={2}
                  style={fillStyle(node.color)}
                >
                  <title>{node.caption.join('\n')}</title>
                </rect>
                {node.variant === 'scale-out' && (
                  <rect
                    x={node.x0}
                    y={node.y0}
                    width={node.x1 - node.x0}
                    height={node.y1 - node.y0}
                    rx={2}
                    fill={`url(#${hatchId})`}
                    className="cost-sankey-overlay"
                  />
                )}
              </g>
            ))}
          </g>
          <g aria-hidden="true">
            {layout.nodes.map((node) => (
              <NodeLabel
                key={node.id}
                node={node}
                columns={layout.columns}
                lineHeight={lineHeight}
                plateId={plateId}
              />
            ))}
          </g>
          {showTotal && (
            <TotalLine
              categories={categories}
              y={totalY}
              width={layout.width}
              lineHeight={lineHeight}
              totalCU={totalCU}
              paid={showPaid ? totalCC : undefined}
            />
          )}
        </svg>
      )}
    </div>
  );
}
