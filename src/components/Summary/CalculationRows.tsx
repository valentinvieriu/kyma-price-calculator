import { useAtomValue } from 'jotai';
import {
  calculationViewAtom,
  type CalculationRow,
} from '../../state/breakdown/calculationView';
import './Summary.css';

function Row({ operator, label, value, result }: CalculationRow) {
  return (
    <div
      className={`summary-calc-row${result ? ' summary-calc-row--result' : ''}`}
    >
      <span className="summary-calc-operator" aria-hidden="true">
        {operator}
      </span>
      <span>{label}</span>
      <span className="summary-calc-value">{value}</span>
    </div>
  );
}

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
      <div className="summary-calc-rows">
        {rows.map((row) => (
          <Row key={row.label} {...row} />
        ))}
      </div>
    </>
  );
}
