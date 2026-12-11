import { useAtomValue } from 'jotai';
import { Card, Link, Title } from '@ui5/webcomponents-react';
import { canScaleAtom } from '../../state/costState';
import HelpLink from '../common/HelpLink';
import CostBar, { CostFlowAction } from './CostBar';
import CalculationPanel from './CalculationPanel';
import CostRange from './CostRange';
import './Summary.css';

interface Props {
  // Opens the assumptions behind the estimate, wherever the page keeps them.
  onShowAssumptions?: () => void;
  // Inside a dialog that already has a title: no card surface, no heading.
  embedded?: boolean;
}

// The make-up of the total, beside the inputs: the range with autoscaling,
// the calculation and where the cost goes. The total itself is in the
// page title, which stays in view.
export default function Summary({ onShowAssumptions, embedded }: Props) {
  const canScale = useAtomValue(canScaleAtom);

  const body = (
    <div className="summary-body">
      {/* The same heading as the guided estimate, so the side cards of both
          modes look alike. */}
      {!embedded && (
        <div className="summary-head">
          <Title level="H2" size="H5">
            Cost Breakdown
          </Title>
          <CostFlowAction />
        </div>
      )}
      {!canScale && (
        <section aria-label="Fixed size">
          <span className="caption">
            Fixed-size pools: the cost does not change with load.
          </span>
        </section>
      )}
      <CostRange />
      <CalculationPanel />
      <div className="summary-help">
        <HelpLink docKey="metering">How Capacity Units are calculated</HelpLink>
        {onShowAssumptions && (
          <Link design="Default" onClick={onShowAssumptions}>
            Assumptions and Notes
          </Link>
        )}
      </div>
      <CostBar />
    </div>
  );

  if (embedded) {
    return (
      <div id="cost-summary" className="summary summary--embedded">
        {body}
      </div>
    );
  }
  return (
    <Card id="cost-summary" className="summary" accessibleName="Cost breakdown">
      {body}
    </Card>
  );
}
