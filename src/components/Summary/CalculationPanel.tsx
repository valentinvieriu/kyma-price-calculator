import { useAtomValue } from 'jotai';
import { calculationViewAtom } from '../../state/breakdown/calculationView';
import Disclosure from '../common/Disclosure';
import CalculationRows from './CalculationRows';

export default function CalculationPanel() {
  const { hoursLabel, rateLabel } = useAtomValue(calculationViewAtom);
  return (
    <Disclosure
      title="How This Is Calculated"
      className="summary-calculation"
      headerClassName="summary-calc-header"
      aside={
        <span className="summary-calc-settings">
          {hoursLabel}
          <span aria-hidden="true"> · </span>
          {rateLabel}
        </span>
      }
    >
      <CalculationRows />
    </Disclosure>
  );
}
