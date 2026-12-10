import { ANCHORS } from '../anchors';
import { useAtomValue } from 'jotai';
import {
  AnalyticalCardHeader,
  Card,
  NumericSideIndicator,
} from '@ui5/webcomponents-react';
import config from '../../config.json';
import { summaryHeadlineAtom } from '../../state/breakdown/summaryHeadline';
import { formatCost, formatCU } from '../../utils/format';
import CostBar from './CostBar';
import ExportButtons from './ExportButtons';
import CalculationPanel from './CalculationPanel';
import CostRange from './CostRange';
import './Summary.css';

// Kept short so the total and its make-up stay visible together; every charge
// is in the cost flow and in the exports.
export default function Summary() {
  const headline = useAtomValue(summaryHeadlineAtom);

  return (
    <Card
      id={ANCHORS.costSummary}
      className="summary"
      accessibleName="Cost estimate"
      header={
        <AnalyticalCardHeader
          id="total-in-currency"
          titleText={headline.title}
          subtitleText={headline.subtitle}
          value={formatCost(headline.totalCC)}
          scale={config.CurrencyCode}
        >
          <NumericSideIndicator
            id="total-capacity-units"
            titleText="Capacity units"
            // The component renders number and unit without a space between.
            number={formatCU(headline.totalCU)}
          />
        </AnalyticalCardHeader>
      }
    >
      <div className="summary-body">
        <CostRange />
        <CalculationPanel />
        <section aria-label="Cost by category" className="summary-composition">
          <CostBar />
        </section>
        <section aria-label="Export">
          <ExportButtons />
        </section>
      </div>
    </Card>
  );
}
