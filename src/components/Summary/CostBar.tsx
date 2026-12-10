import { useState } from 'react';
import { useAtom, useAtomValue } from 'jotai';
import {
  Bar,
  Button,
  Dialog,
  SegmentedButton,
  SegmentedButtonItem,
} from '@ui5/webcomponents-react';
import {
  costBreakdownViewAtom,
  type BreakdownGroup,
} from '../../state/breakdown/costBreakdownView';
import { BreakdownView, breakdownViewAtom } from '../../state/uiState';
import { formatCU, formatCost, formatPercent } from '../../utils/format';
import CostSankey from './CostSankey';
import './CostBar.css';

function CostList({ groups }: { groups: BreakdownGroup[] }) {
  if (groups.length === 0) {
    return <p className="cost-sankey-empty">No costs to show.</p>;
  }

  return (
    <div className="cost-list">
      {groups.map(
        ({ id, header, color, categoryCU, share: categoryShare, lines }) => (
          <div key={id} className="cost-list-group">
            <div className="cost-list-group-head">
              <span className="cost-list-group-title">
                <span
                  className="cost-list-dot"
                  style={{ backgroundColor: color }}
                  aria-hidden="true"
                />
                {header}
              </span>
              <span className="cost-list-group-value">
                {formatCU(categoryCU)}
                <span className="cost-list-share">
                  {' '}
                  · {formatPercent(categoryShare)}
                </span>
              </span>
            </div>
            <div className="cost-list-bar-track" aria-hidden="true">
              <div
                className="cost-list-bar-fill"
                style={{
                  transform: `scaleX(${categoryShare})`,
                  backgroundColor: color,
                }}
              />
            </div>
            <ul className="cost-list-lines">
              {lines.map(({ text, description, cu, scaleOut }, index) => (
                <li key={index} className="cost-list-line">
                  <span className="cost-list-line-text">
                    {scaleOut && (
                      <span
                        className="cost-list-scale-swatch"
                        style={{ backgroundColor: color }}
                        aria-hidden="true"
                      />
                    )}
                    <span>
                      {text}
                      <span className="cost-list-line-desc">
                        {' '}
                        · {description}
                      </span>
                    </span>
                  </span>
                  <span className="cost-list-line-cu">{formatCU(cu)}</span>
                </li>
              ))}
            </ul>
          </div>
        ),
      )}
    </div>
  );
}

// The breakdown of every charge into its category, either as a flow diagram
// or a compact itemized list, with a full-size cost flow in a dialog. The
// visually hidden list exposes category totals consistently to screen readers.
export default function CostBar() {
  const { title, total, groups, legend } = useAtomValue(costBreakdownViewAtom);
  const [view, setView] = useAtom(breakdownViewAtom);
  const [fullOpen, setFullOpen] = useState(false);

  return (
    <div className="cost-bar">
      <div className="cost-bar-toolbar">
        <span className="cost-bar-caption">{title}</span>
        <div className="cost-bar-controls">
          <SegmentedButton
            className="cost-bar-view-toggle"
            accessibleName="Breakdown view"
            onSelectionChange={(event) => {
              const next = event.detail.selectedItems[0]?.dataset.view as
                | BreakdownView
                | undefined;
              if (next === 'flow' || next === 'list') setView(next);
            }}
          >
            <SegmentedButtonItem data-view="flow" selected={view === 'flow'}>
              Flow
            </SegmentedButtonItem>
            <SegmentedButtonItem data-view="list" selected={view === 'list'}>
              List
            </SegmentedButtonItem>
          </SegmentedButton>
          <Button
            design="Transparent"
            icon="full-screen"
            tooltip="Show the cost flow in full"
            accessibleName="Show the cost flow in full"
            onClick={() => setFullOpen(true)}
          />
        </div>
      </div>
      {view === 'flow' ? (
        <CostSankey detail="compact" />
      ) : (
        <CostList groups={groups} />
      )}
      <ul className="cost-bar-legend">
        {legend.map(({ id, label, cu, share, scaling }) => (
          <li key={id} id={id}>
            {label}
            {scaling &&
              `, ${formatCost(scaling.minCu)} – ${formatCU(scaling.maxCu)} with scaling`}
            : <span className="value">{formatCost(cu)} CU</span>,{' '}
            {formatPercent(share)}
          </li>
        ))}
        <li id="total-cost">
          Total: <span className="value">{formatCost(total)} CU</span>
        </li>
      </ul>
      <Dialog
        className="cost-flow-dialog"
        open={fullOpen}
        headerText={title}
        onClose={() => setFullOpen(false)}
        footer={
          <Bar
            design="Footer"
            endContent={
              <Button design="Emphasized" onClick={() => setFullOpen(false)}>
                Close
              </Button>
            }
          />
        }
      >
        {fullOpen && <CostSankey detail="full" />}
      </Dialog>
    </div>
  );
}
