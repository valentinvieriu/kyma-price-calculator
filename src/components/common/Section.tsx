import { ReactNode } from 'react';
import { useAtomValue } from 'jotai';
import { Card, CardHeader } from '@ui5/webcomponents-react';
import { timeConsumptionState } from '../../state/additionalConfig/timeConsumptionState';
import { describeBillingPeriod } from '../../utils/billingPeriod';
import { formatCU } from '../../utils/format';
import './Section.css';

interface Props {
  id: string;
  title: string;
  subtitle: string;
  subtotal: number;
  // Marks sections a cluster can do without, e.g. storage and services.
  optional?: boolean;
  children: ReactNode;
}

// A configuration area whose header always shows what it adds to the total.
export default function Section({
  id,
  title,
  subtitle,
  subtotal,
  optional,
  children,
}: Props) {
  const hours = useAtomValue(timeConsumptionState);
  const period = describeBillingPeriod(hours);

  return (
    <Card
      id={id}
      className="section"
      accessibleName={title}
      header={
        <CardHeader
          titleText={title}
          subtitleText={subtitle}
          action={
            <span className="section-action">
              <span className="section-subtotal">
                {formatCU(subtotal)}
                <span className="section-subtotal-unit"> {period.perUnit}</span>
              </span>
              {optional && <span className="section-optional">Optional</span>}
            </span>
          }
        />
      }
    >
      <div className="section-content">{children}</div>
    </Card>
  );
}
