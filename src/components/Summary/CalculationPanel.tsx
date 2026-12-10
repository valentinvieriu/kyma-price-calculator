import { billingOpenerId } from '../anchors';
import { useState } from 'react';
import { useAtomValue, useSetAtom } from 'jotai';
import { Link, Panel } from '@ui5/webcomponents-react';
import {
  calculationViewAtom,
  type CalculationRow,
} from '../../state/breakdown/calculationView';
import { BillingSetting, billingEditorState } from '../../state/uiState';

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

// How the total comes about, and the two assumptions behind it. They stay
// editable from the collapsed header, where the total is read; the chart
// below shows what the Capacity Units are made of.
export default function CalculationPanel() {
  const { hoursLabel, rateLabel, rows } = useAtomValue(calculationViewAtom);
  const edit = useSetAtom(billingEditorState);
  const [collapsed, setCollapsed] = useState(true);

  const editLink = (setting: BillingSetting, text: string, label: string) => (
    <Link
      id={billingOpenerId(setting, 'summary')}
      endIcon="edit"
      accessibleName={label}
      onClick={() => edit({ setting, source: 'summary' })}
    >
      {text}
    </Link>
  );

  return (
    <Panel
      className="summary-calculation"
      collapsed={collapsed}
      noAnimation
      accessibleName="How this is calculated"
      onToggle={(event) => setCollapsed(event.target.collapsed)}
      header={
        <div className="summary-calc-header">
          <button
            type="button"
            className="summary-calc-title"
            aria-expanded={!collapsed}
            onClick={() => setCollapsed(!collapsed)}
          >
            How this is calculated
          </button>
          <span className="summary-calc-settings">
            {editLink('hours', hoursLabel, 'Edit running hours')}
            <span aria-hidden="true">·</span>
            {editLink('rate', rateLabel, 'Edit conversion rate')}
          </span>
        </div>
      }
    >
      <p className="summary-calc-lead">
        Everything is metered hourly in Capacity Units (CU), starting when your
        Kyma environment is created.
      </p>
      <div className="summary-calc-rows">
        {rows.map((row) => (
          <Row key={row.label} {...row} />
        ))}
      </div>
    </Panel>
  );
}
