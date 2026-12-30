import { useAtomValue } from 'jotai';
import { Card } from '@ui5/webcomponents-react/Card';
import { CardHeader } from '@ui5/webcomponents-react/CardHeader';
import { canScaleAtom } from '../../state/costState';
import { costPrecisionAtom } from '../../state/displaySettings';
import {
  activeScenarioCategoriesAtom,
  effectiveScenarioAtom,
} from '../../state/scenarioState';
import { billingPeriodAtom } from '../../state/additionalConfig/billingPeriodState';
import { formatCU, formatCurrency, formatEstimate } from '../../utils/format';
import HeaderKpi from '../PageLayout/HeaderKpi';
import { EditPricingButton } from '../Settings/PricingAssumptions';
import { calculationViewAtom } from '../../state/breakdown/calculationView';
import { HERO_LABELS } from './heroLabels';
import CostBar from './CostBar';
import CostRange from './CostRange';
import CopyCuButton from './CopyCuButton';
import Architecture, { ExpandArchitecture } from './Architecture';
import './Summary.css';

interface Props {
  // Opens the assumptions behind the estimate, wherever the page keeps them.
  onShowAssumptions?: () => void;
  // Inside a dialog that already has a title: no card surface, no heading.
  embedded?: boolean;
}

// The footer carries the currency total's id when the summary is in a dialog.
function EstimatedCost({
  onShowAssumptions: _onShowAssumptions,
  embedded,
}: Props) {
  const canScale = useAtomValue(canScaleAtom);
  const precision = useAtomValue(costPrecisionAtom);
  const scenario = useAtomValue(effectiveScenarioAtom);
  const { totalCosts } = useAtomValue(activeScenarioCategoriesAtom);
  const period = useAtomValue(billingPeriodAtom);
  const { rateLabel } = useAtomValue(calculationViewAtom);

  return (
    <div className="summary-pricing">
      <HeaderKpi
        estimate={formatEstimate(
          HERO_LABELS[scenario],
          totalCosts,
          period.unit,
          precision,
        )}
        hero
        id={embedded ? undefined : 'total-in-currency'}
        value={formatCurrency(totalCosts.CC, precision)}
        caption={
          <>
            {scenario !== 'estimated' && `${HERO_LABELS[scenario]} `}
            per {period.unit} ·{' '}
            <span id="total-cost">
              <span className="value">
                {formatCU(totalCosts.CU, precision)}
              </span>
            </span>{' '}
            · {rateLabel}
          </>
        }
        captionAction={
          <>
            <CopyCuButton cu={totalCosts.CU} />
            <EditPricingButton />
          </>
        }
      />
      {canScale && <CostRange />}
      <CostBar />
    </div>
  );
}

export default function Summary(props: Props) {
  if (props.embedded) {
    return (
      <div id="cost-summary" className="summary summary--embedded">
        <div className="summary-body">
          <EstimatedCost {...props} />
        </div>
      </div>
    );
  }
  return (
    <div id="cost-summary" className="summary">
      <Card
        accessibleName="Estimated Cost"
        header={<CardHeader titleText="Estimated Cost" />}
      >
        <div className="summary-body">
          <EstimatedCost {...props} />
        </div>
      </Card>
      <Card
        accessibleName="Architecture"
        header={
          <CardHeader
            titleText="Architecture"
            action={<ExpandArchitecture />}
          />
        }
      >
        <div className="architecture-card-body">
          <Architecture />
        </div>
      </Card>
    </div>
  );
}
