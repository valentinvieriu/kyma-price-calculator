import { useState } from 'react';
import { useAtomValue } from 'jotai';
import { Panel } from '@ui5/webcomponents-react';
import config from '../../config.json';
import { timeConsumptionState } from '../../state/additionalConfig/timeConsumptionState';
import { applyConversionRateState } from '../../state/additionalConfig/applyConversionRateState';
import { formatCost } from '../../utils/format';
import CalculationRows from './CalculationRows';
import '../common/Disclosure.css';

// How the total comes about, and the two assumptions behind it, which are set
// in the Billing section.
export default function CalculationPanel() {
  const hours = useAtomValue(timeConsumptionState);
  const rate = useAtomValue(applyConversionRateState);
  const [collapsed, setCollapsed] = useState(true);

  const rateLabel = `${formatCost(rate)} ${config.CurrencyCode}/CU`;
  return (
    <Panel
      className="summary-calculation disclosure"
      collapsed={collapsed}
      noAnimation
      accessibleName="How this is calculated"
      onToggle={(event) => setCollapsed(event.target.collapsed)}
      header={
        <div className="summary-calc-header">
          <button
            type="button"
            className="disclosure-title"
            aria-expanded={!collapsed}
            onClick={() => setCollapsed(!collapsed)}
          >
            How This Is Calculated
          </button>
          <span className="summary-calc-settings">
            {hours} h<span aria-hidden="true"> · </span>
            {rateLabel}
          </span>
        </div>
      }
    >
      <CalculationRows />
    </Panel>
  );
}
