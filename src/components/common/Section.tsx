import { ReactNode } from 'react';
import { useAtomValue } from 'jotai';
import { Card } from '@ui5/webcomponents-react/Card';
import { Title } from '@ui5/webcomponents-react/Title';
import { Tag } from '@ui5/webcomponents-react/Tag';
import { applyConversionRateState } from '../../state/additionalConfig/applyConversionRateState';
import { timeConsumptionState } from '../../state/additionalConfig/timeConsumptionState';
import { costPrecisionAtom } from '../../state/displaySettings';
import { formatCurrency } from '../../utils/format';
import { describeBillingPeriod } from '../../utils/billingPeriod';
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
        {toolbar}
        {subtotal !== undefined && (
          <span className="section-cost">
            <span
              className={`section-subtotal${subtotal === 0 ? ' section-subtotal--zero' : ''}`}
            >
              {formatCurrency(subtotal * rate, precision)}
            </span>
            <span className="section-subtotal-unit"> {period.perUnit}</span>
          </span>
        )}
      </div>
    ) : undefined;
  // A custom header (not UI5 CardHeader) so the "Optional" chip can sit beside
  // the title, matching the per-service "Free" chips. Title styling mirrors
  // CardHeader's so cards stay consistent with ones that still use it.
  const header = (
    <div slot="header" className="section-header">
      <div className="section-header-main">
        <Title
          level="H2"
          size="H6"
          wrappingType="Normal"
          className="section-title"
        >
          {title}
        </Title>
        {optional && (
          <Tag design="Set2" colorScheme="5" hideStateIcon>
            Optional
          </Tag>
        )}
      </div>
      {action}
    </div>
  );
  return (
    <div id={id} tabIndex={-1}>
      <Card accessibleName={title} header={header}>
        <div className="section-content">
          {description && <p className="section-description">{description}</p>}
          {children}
        </div>
      </Card>
    </div>
  );
}
