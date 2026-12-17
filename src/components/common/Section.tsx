import { ReactNode, useId } from 'react';
import { useAtomValue } from 'jotai';
import { Title, Toolbar } from '@ui5/webcomponents-react';
import { applyConversionRateState } from '../../state/additionalConfig/applyConversionRateState';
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
  // `ToolbarButton`s that act on this section, shown top right.
  actions?: ReactNode;
  children: ReactNode;
}

// A configuration area: one surface with a compact title bar (title, what it
// adds to the total, its actions) ruled off from the content, so each area
// reads as its own panel. The description opens the content, not the bar.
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
  const period = describeBillingPeriod(useAtomValue(timeConsumptionState));
  const titleId = useId();
  return (
    <section id={id} className="section" aria-labelledby={titleId}>
      <div className="section-head">
        <div className="section-head-text">
          <Title id={titleId} level="H3" size="H4">
            {title}
          </Title>
        </div>
        <div className="section-head-side">
          {subtotal !== undefined && (
            <span className="section-action">
              <span
                className={`section-subtotal${subtotal === 0 ? ' section-subtotal--zero' : ''}`}
              >
                {formatCurrency(subtotal * rate)}
                <span className="section-subtotal-unit"> {period.perUnit}</span>
              </span>
              {optional && <span className="caption">Optional</span>}
            </span>
          )}
          {actions && (
            <Toolbar
              className="section-toolbar"
              design="Transparent"
              accessibleName={`${title} actions`}
            >
              {actions}
            </Toolbar>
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
