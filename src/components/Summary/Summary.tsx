import { useAtom, useAtomValue } from 'jotai';
import { Card } from '@ui5/webcomponents-react/Card';
import Tabs from '../../ui/fields/Tabs';
import { estimateViewAtom } from '../../state/architecture';
import { canScaleAtom } from '../../state/costState';
import { costPrecisionAtom } from '../../state/displaySettings';
import {
  activeScenarioCategoriesAtom,
  effectiveScenarioAtom,
} from '../../state/scenarioState';
import { billingPeriodAtom } from '../../state/additionalConfig/billingPeriodState';
import { formatCU, formatCurrency, formatEstimate } from '../../utils/format';
import HeaderKpi from '../PageLayout/HeaderKpi';
import PricingAssumptions from '../Settings/PricingAssumptions';
import { HERO_LABELS } from './heroLabels';
import CostBar from './CostBar';
import CalculationPanel from './CalculationPanel';
import CostRange from './CostRange';
import Architecture from './Architecture';
import './Summary.css';

const views = [
  { value: 'pricing', label: 'Pricing' },
  { value: 'architecture', label: 'Architecture' },
];

interface Props {
  // Opens the assumptions behind the estimate, wherever the page keeps them.
  onShowAssumptions?: () => void;
  // Inside a dialog that already has a title: no card surface, no heading.
  embedded?: boolean;
}

// The total and pricing assumptions stay visible in both views. The footer
// carries the currency total's id when the summary is in a dialog.
export default function Summary({ onShowAssumptions, embedded }: Props) {
  const [view, setView] = useAtom(estimateViewAtom);
  const canScale = useAtomValue(canScaleAtom);
  const precision = useAtomValue(costPrecisionAtom);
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
            precision,
          )}
          hero
          id={embedded ? undefined : 'total-in-currency'}
          label={HERO_LABELS[scenario]}
          value={formatCurrency(totalCosts.CC, precision)}
          caption={
            <>
              per {period.unit} ·{' '}
              <span id="total-cost">
                <span className="value">
                  {formatCU(totalCosts.CU, precision)}
                </span>
              </span>
            </>
          }
          valueAction={
            <CalculationPanel
              cu={totalCosts.CU}
              onShowAssumptions={onShowAssumptions}
            />
          }
        >
          <PricingAssumptions />
        </HeaderKpi>
      </section>
      <Tabs
        accessibleName="Estimate view"
        options={views}
        value={view}
        onChange={setView}
      >
        {view === 'architecture' ? (
          <Architecture />
        ) : (
          <div className="summary-pricing">
            {canScale ? (
              <CostRange />
            ) : (
              <section aria-label="Fixed size" className="caption">
                Fixed-size pools: the cost does not change with load.
              </section>
            )}
            <CostBar />
          </div>
        )}
      </Tabs>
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
