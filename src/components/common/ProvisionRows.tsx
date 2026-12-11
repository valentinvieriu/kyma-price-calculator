import { ReactNode } from 'react';
import './ProvisionRows.css';

export interface ProvisionRow {
  label: string;
  value: ReactNode;
  // Quiet text after the value, e.g. what a VM size is made of.
  note?: ReactNode;
  // A link to the documentation, at the end of the row.
  help?: ReactNode;
}

// The provisioning parameters of one pool: label on the left, the value next
// to it. The same list in Guided's summary and in Advanced.
export default function ProvisionRows({ rows }: { rows: ProvisionRow[] }) {
  return (
    <dl className="provision-rows">
      {rows.map(({ label, value, note, help }) => (
        <div className="provision-row" key={label}>
          <dt>{label}</dt>
          <dd>
            {value}
            {note && <span className="provision-note">{note}</span>}
          </dd>
          {help ?? <span />}
        </div>
      ))}
    </dl>
  );
}
