import { ReactNode, useId } from 'react';
import { useAtomValue } from 'jotai';
import { Title } from '@ui5/webcomponents-react';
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
  const titleId = useId();
  const toolbar = actions && (
    <div
      className="section-toolbar kpc-inline"
      role="group"
      aria-label={`${title} actions`}
    >
      {actions}
    </div>
  );
  return (
    <section
      id={id}
      className="section"
      tabIndex={-1}
      aria-labelledby={titleId}
    >
      <div className="section-head">
        <div className="section-head-text kpc-inline">
          <Title id={titleId} level="H3" size="H4">
            {title}
          </Title>
          {subtotal !== undefined && toolbar}
        </div>
        <div className="section-head-side">
          {subtotal !== undefined ? (
            <span className="section-action">
              <span
                className={`section-subtotal${subtotal === 0 ? ' section-subtotal--zero' : ''}`}
              >
                {formatCurrency(subtotal * rate, precision)}
                <span className="section-subtotal-unit"> {period.perUnit}</span>
              </span>
              {optional && <span className="caption">Optional</span>}
            </span>
          ) : (
            toolbar
          )}
        </div>
      </div>
      <div className="section-content">
        {description && <p className="section-description">{description}</p>}
        {children}
      </div>
    </section>
  );
}
