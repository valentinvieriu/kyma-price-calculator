import { CostRangeBlock } from '../../components/Summary/CostRange';
import { BillRangeView } from './billRange';

// Where a bill landed between what its cluster's configuration costs over
// the period with every pool at its minimum and at its maximum. The look of
// the estimate's range, read only, with the billed figure marked. A cluster
// that cannot scale has no range to show, only its sentence.
export default function BillRange({ view }: { view: BillRangeView }) {
  return (
    <CostRangeBlock
      title="Range for This Period"
      track={view.fixed ? null : view}
      figures={view.figures}
      selected="billed"
      legend="Cost for this period"
      ariaLabel="Range for this period"
      readOnly
    >
      <p className="statement-note">{view.sentence}</p>
    </CostRangeBlock>
  );
}
