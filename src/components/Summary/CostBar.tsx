import { CSSProperties, useState } from 'react';
import { useAtomValue } from 'jotai';
import Button from '../../ui/actions/Button';
import Dialog from '../../ui/overlays/Dialog';
import { applyConversionRateState } from '../../state/additionalConfig/applyConversionRateState';
import { formatCU, formatCurrency, formatPercent } from '../../utils/format';
import { costCategoriesAtom } from '../../state/breakdown/costCategories';
import { costPrecisionAtom } from '../../state/displaySettings';
import { costLineCountAtom } from '../../state/breakdown/costLines';
import CostSankey from './CostSankey';
import './CostBar.css';

const TITLE = 'Cost Flow';
const SINGLE_HINT = 'Shows how charges flow once there is more than one';
const INLINE_FLOW_MIN_LINES = 3;

// The wide card's dialog has room for the full flow through to the total.
export function CostFlowAction() {
  const [open, setOpen] = useState(false);
  const lineCount = useAtomValue(costLineCountAtom);
  const single = lineCount < 2;

  return (
    <>
      <span title={single ? SINGLE_HINT : undefined}>
        <Button
          design="Transparent"
          icon={
            lineCount >= INLINE_FLOW_MIN_LINES ? 'full-screen' : 'org-chart'
          }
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
      >
        {open && <CostSankey detail="full" dense />}
      </Dialog>
    </>
  );
}

export default function CostBar() {
  const categories = useAtomValue(costCategoriesAtom);
  const precision = useAtomValue(costPrecisionAtom);
  const showFlow = useAtomValue(costLineCountAtom) >= INLINE_FLOW_MIN_LINES;
  const rate = useAtomValue(applyConversionRateState);
  const total = categories.reduce((sum, { cu }) => sum + cu, 0);
  const share = (cu: number) => (total > 0 ? cu / total : 0);

  return (
    <section aria-label="Cost by category" className="summary-composition">
      {showFlow && <CostSankey detail="compact" dense />}
      {/* The chart describes the individual charges. Screen readers also
          need the category amounts and shares shown in its captions. */}
      <ul className={showFlow ? 'visually-hidden' : 'cost-split-lines'}>
        {categories.map(({ id, label, cu, color }) => (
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
                <span className="value">{formatCU(cu, precision)}</span>
              </span>
            </span>
            <span className="cost-split-amount">
              {formatCurrency(cu * rate, precision)}
            </span>
            <span className="cost-split-share">{formatPercent(share(cu))}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
