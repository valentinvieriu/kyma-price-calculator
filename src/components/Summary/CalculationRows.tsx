import { useAtomValue } from 'jotai';
import { calculationViewAtom } from '../../state/breakdown/calculationView';
import Equation from '../common/Equation';
import './Summary.css';

// The total of the inspected scenario as a calculation: hourly usage × hours ×
// price per Capacity Unit, labelled for the billing duration.
export default function CalculationRows() {
  const { rows } = useAtomValue(calculationViewAtom);
  return (
    <>
      <p className="summary-calc-lead">
        Everything is metered hourly in Capacity Units (CU), starting when your
        Kyma environment is created.
      </p>
      <Equation terms={rows} label="Calculation" />
    </>
  );
}
