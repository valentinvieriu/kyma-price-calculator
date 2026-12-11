import { ReactNode } from 'react';
import { useAtomValue } from 'jotai';
import config from '../../config.json';
import { totalCostsAtom } from '../../state/costState';
import { timeConsumptionState } from '../../state/additionalConfig/timeConsumptionState';
import { applyConversionRateState } from '../../state/additionalConfig/applyConversionRateState';
import {
  formatCU,
  formatCost,
  formatCurrency,
  formatNumber,
} from '../../utils/format';
import './Summary.css';

interface RowProps {
  operator?: string;
  label: string;
  value: ReactNode;
  result?: boolean;
}

function Row({ operator, label, value, result }: RowProps) {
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

// The total as a calculation: hourly usage × hours × price per Capacity Unit.
export default function CalculationRows() {
  const hours = useAtomValue(timeConsumptionState);
  const rate = useAtomValue(applyConversionRateState);
  const total = useAtomValue(totalCostsAtom);

  // Hourly prices are multiples of 0.12, 0.02 and 0.000625 CU, so six
  // decimals show them exactly and the rows multiply out to the total.
  const perHour = `${formatNumber(total.CU / hours, 6)} CU/h`;

  return (
    <>
      <p className="summary-calc-lead">
        Everything is metered hourly in Capacity Units (CU), starting when your
        Kyma environment is created.
      </p>
      <div className="summary-calc-rows">
        <Row label="Your Cluster, per Hour" value={perHour} />
        <Row
          operator="×"
          label="Running Hours per Month"
          value={`${hours} h`}
        />
        <Row operator="=" label="Monthly Usage" value={formatCU(total.CU)} />
        <Row
          operator="×"
          label="Conversion Rate"
          value={`${formatCost(rate)} ${config.CurrencyCode}/CU`}
        />
        <Row
          operator="="
          label="Monthly Cost"
          value={formatCurrency(total.CC)}
          result
        />
      </div>
    </>
  );
}
