import { CSSProperties, useState } from 'react';
import { useAtomValue } from 'jotai';
import { Bar, Button, Dialog } from '@ui5/webcomponents-react';
import { applyConversionRateState } from '../../state/additionalConfig/applyConversionRateState';
import { formatCost, formatCurrency, formatPercent } from '../../utils/format';
import useMediaQuery from '../common/useMediaQuery';
import { costCategoriesAtom } from '../../state/breakdown/costCategories';
import { costLineGroupsAtom } from '../../state/breakdown/costLines';
import CostSankey from './CostSankey';
import './CostBar.css';

const TITLE = 'Cost Flow';
const SINGLE_HINT = 'Shows how charges flow once there is more than one';

// The flow of every charge into its category, summed up to the total, in a
// dialog of its own: the chart needs more room than the side card has, and
// opening it on request keeps the card from changing while the inputs do.
export function CostFlowAction() {
  const [open, setOpen] = useState(false);
  const groups = useAtomValue(costLineGroupsAtom);
  // On a phone the category rows carry the breakdown: the chart would not fit.
  const compact = useMediaQuery('(max-width: 960px)');
  if (compact) return null;
  // With one charge the flow says nothing the rows do not: the button stays
  // so the layout does not move, but is off.
  const single = groups.reduce((n, { lines }) => n + lines.length, 0) < 2;

  return (
    <>
      <span title={single ? SINGLE_HINT : undefined}>
        <Button
          design="Transparent"
          icon="org-chart"
          className="cost-flow-action"
          disabled={single}
          onClick={() => setOpen(true)}
        >
          {TITLE}
        </Button>
      </span>
      <Dialog
        className="cost-flow-dialog"
        open={open && !single}
        initialFocus="cost-flow-close"
        headerText={TITLE}
        onClose={() => setOpen(false)}
        footer={
          <Bar
            design="Footer"
            endContent={
              <Button
                id="cost-flow-close"
                design="Emphasized"
                onClick={() => setOpen(false)}
              >
                Close
              </Button>
            }
          />
        }
      >
        {open && <CostSankey detail="full" dense />}
      </Dialog>
    </>
  );
}

// Where the cost goes, always as rows: dot, category, what you pay and the
// share of the total. The rows are plain text, so screen readers read the
// same figures. Capacity Units, and the range with autoscaling, go in a
// caption under the name.
export default function CostBar() {
  const categories = useAtomValue(costCategoriesAtom);
  const rate = useAtomValue(applyConversionRateState);
  const total = categories.reduce((sum, { cu }) => sum + cu, 0);
  const share = (cu: number) => (total > 0 ? cu / total : 0);

  return (
    <section aria-label="Cost by category" className="summary-composition">
      <ul className="cost-split-lines">
        {categories.map(({ id, label, cu, minCu, maxCu, color }) => (
          <li
            key={id}
            id={id}
            className={cu > 0 ? undefined : 'cost-split-row--empty'}
          >
            <span
              className="cost-split-dot"
              style={{ '--dot-color': color } as CSSProperties}
            />
            <span className="cost-split-name">
              {label}
              <span className="cost-split-caption">
                <span className="value">{formatCost(cu)} CU</span>
                {maxCu > minCu &&
                  ` · ${formatCost(minCu)} – ${formatCost(maxCu)}`}
              </span>
            </span>
            <span className="cost-split-amount">
              {formatCurrency(cu * rate)}
            </span>
            <span className="cost-split-share">{formatPercent(share(cu))}</span>
          </li>
        ))}
        <li id="total-cost" className="cost-split-total">
          <span className="cost-split-name">
            Total
            <span className="cost-split-caption">
              <span className="value">{formatCost(total)} CU</span>
            </span>
          </span>
          <span className="cost-split-amount">
            {formatCurrency(total * rate)}
          </span>
        </li>
      </ul>
    </section>
  );
}
