import { useAtomValue } from 'jotai';
import { Card, Title } from '@ui5/webcomponents-react';
import { canScaleAtom } from '../../state/costState';
import {
  activeScenarioCategoriesAtom,
  effectiveScenarioAtom,
} from '../../state/scenarioState';
import { billingPeriodAtom } from '../../state/additionalConfig/billingPeriodState';
import { formatCU, formatCurrency, formatEstimate } from '../../utils/format';
import Link from '../../ui/actions/Link';
import HeaderKpi from '../PageLayout/HeaderKpi';
import CopyCuButton from './CopyCuButton';
import { HERO_LABELS } from './heroLabels';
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

// The answer, beside the inputs: the total of the inspected scenario as the
// hero, the range with autoscaling, then the math (where the cost goes and
// how it is calculated). The card sticks beside the inputs; narrow screens
// show the total in the footer, which carries the currency total's id there.
export default function Summary({ onShowAssumptions, embedded }: Props) {
  const canScale = useAtomValue(canScaleAtom);
  const scenario = useAtomValue(effectiveScenarioAtom);
  const { totalCosts } = useAtomValue(activeScenarioCategoriesAtom);
  const period = useAtomValue(billingPeriodAtom);

  const body = (
    <div className="summary-body">
      <section className="summary-hero" aria-label="Estimated cost">
        <HeaderKpi
          estimate={formatEstimate(
            HERO_LABELS[scenario],
            totalCosts,
            period.unit,
          )}
          hero
          id={embedded ? undefined : 'total-in-currency'}
          label={HERO_LABELS[scenario]}
          value={formatCurrency(totalCosts.CC)}
          caption={
            <>
              per {period.unit} ·{' '}
              <span id="total-cost">
                <span className="value">{formatCU(totalCosts.CU)}</span>
              </span>
            </>
          }
          captionAction={<CopyCuButton cu={totalCosts.CU} />}
        />
      </section>
      {!canScale && (
        <section aria-label="Fixed size">
          <span className="caption">
            Fixed-size pools: the cost does not change with load.
          </span>
        </section>
      )}
      <CostRange />
      {/* The same heading as the guided estimate, so the side cards of both
          modes look alike; a dialog has its own title. */}
      {!embedded && (
        <div className="summary-head">
          <Title level="H2" size="H5">
            Cost Breakdown
          </Title>
          <CostFlowAction />
        </div>
      )}
      <CostBar />
      <CalculationPanel />
      <div className="summary-help">
        <HelpLink docKey="metering">How Capacity Units are calculated</HelpLink>
        {onShowAssumptions && (
          <Link onClick={onShowAssumptions}>Assumptions and Notes</Link>
        )}
      </div>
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
