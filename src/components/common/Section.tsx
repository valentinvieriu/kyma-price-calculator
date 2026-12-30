import { ReactNode } from 'react';
import { useAtomValue } from 'jotai';
import { Card } from '@ui5/webcomponents-react/Card';
import { CardHeader } from '@ui5/webcomponents-react/CardHeader';
import { applyConversionRateState } from '../../state/additionalConfig/applyConversionRateState';
import { costPrecisionAtom } from '../../state/displaySettings';
import { timeConsumptionState } from '../../state/additionalConfig/timeConsumptionState';
import { describeBillingPeriod } from '../../utils/billingPeriod';
import { formatCurrency } from '../../utils/format';
import './Section.css';

interface Props {
  id: string;
  title: string;
  // One line, sentence case: what the section is for and how it is billed.
  description?: ReactNode;
  // What the section adds to the total; omitted for sections that only show.
  subtotal?: number;
  // Marks sections a cluster can do without, e.g. storage and services.
  optional?: boolean;
  actions?: ReactNode;
  children: ReactNode;
}

// Reserve the trailing edge for prices so they line up across sections,
// even when a location or another action changes its label.
export default function Section({
  id,
  title,
  description,
  subtotal,
  optional,
  actions,
  children,
}: Props) {
  const rate = useAtomValue(applyConversionRateState);
  const precision = useAtomValue(costPrecisionAtom);
  const period = describeBillingPeriod(useAtomValue(timeConsumptionState));
  const toolbar = actions && (
    <div
      className="section-toolbar kpc-inline"
      role="group"
      aria-label={`${title} actions`}
    >
      {actions}
    </div>
  );
  const action =
    subtotal !== undefined || toolbar ? (
      <div className="section-head-side">
        {subtotal !== undefined && (
          <span className="section-action">
            <span
              className={`section-subtotal${subtotal === 0 ? ' section-subtotal--zero' : ''}`}
            >
              {formatCurrency(subtotal * rate, precision)}
              <span className="section-subtotal-unit"> {period.perUnit}</span>
            </span>
            {optional && <span className="caption">Optional</span>}
          </span>
        )}
        {toolbar}
      </div>
    ) : undefined;
  return (
    <div id={id} tabIndex={-1}>
      <Card
        accessibleName={title}
        header={<CardHeader titleText={title} action={action} />}
      >
        <div className="section-content">
          {description && <p className="section-description">{description}</p>}
          {children}
        </div>
      </Card>
    </div>
  );
}
