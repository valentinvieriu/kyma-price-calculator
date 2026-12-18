import { useAtomValue } from 'jotai';
import { Label } from '@ui5/webcomponents-react/Label';
import { calculationViewAtom } from '../../state/breakdown/calculationView';
import Disclosure from '../common/Disclosure';
import CalculationRows from './CalculationRows';

export default function CalculationPanel() {
  const { hoursLabel, rateLabel } = useAtomValue(calculationViewAtom);
  return (
    <div className="summary-calculation">
      <Label wrappingType="Normal">
        {hoursLabel} · {rateLabel}
      </Label>
      <Disclosure title="How This Is Calculated" headerLevel="H3">
        <CalculationRows />
      </Disclosure>
    </div>
  );
}
