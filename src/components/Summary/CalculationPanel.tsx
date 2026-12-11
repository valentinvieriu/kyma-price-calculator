import { useState } from 'react';
import { useAtomValue } from 'jotai';
import { Panel } from '@ui5/webcomponents-react';
import { calculationViewAtom } from '../../state/breakdown/calculationView';
import CalculationRows from './CalculationRows';
import '../common/Disclosure.css';

// How the total comes about, and the two assumptions behind it, which are set
// in the Billing section.
export default function CalculationPanel() {
  const { hoursLabel, rateLabel } = useAtomValue(calculationViewAtom);
  const [collapsed, setCollapsed] = useState(true);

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
            {hoursLabel}
            <span aria-hidden="true"> · </span>
            {rateLabel}
          </span>
        </div>
      }
    >
      <CalculationRows />
    </Panel>
  );
}
