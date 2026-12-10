import { billingOpenerId } from '../anchors';
import { useEffect, useState } from 'react';
import { useAtomValue, useSetAtom } from 'jotai';
import { Button, Link } from '@ui5/webcomponents-react';
import { calculationViewAtom } from '../../state/breakdown/calculationView';
import { summaryHeadlineAtom } from '../../state/breakdown/summaryHeadline';
import { billingEditorState } from '../../state/uiState';
import { formatCU, formatCurrency } from '../../utils/format';
import './MobileTotalBar.css';

// On narrow screens the summary sits below the configuration; keep the total
// visible while editing, until the summary itself scrolls into view.
export default function MobileTotalBar({ summaryId }: { summaryId: string }) {
  const headline = useAtomValue(summaryHeadlineAtom);
  const { hoursLabel, rateLabel } = useAtomValue(calculationViewAtom);
  const edit = useSetAtom(billingEditorState);
  const [summaryVisible, setSummaryVisible] = useState(false);

  useEffect(() => {
    const summary = document.getElementById(summaryId);
    if (!summary) return;
    const observer = new IntersectionObserver(([entry]) =>
      setSummaryVisible(entry.isIntersecting),
    );
    observer.observe(summary);
    return () => observer.disconnect();
  }, [summaryId]);

  return (
    <div className="mobile-total-bar" hidden={summaryVisible}>
      <div className="mobile-total-bar-details">
        <div className="mobile-total-bar-value">
          {headline.prefix}
          {formatCurrency(headline.totalCC)} {headline.periodPerUnit}
        </div>
        {headline.autoscalingHint && (
          <div className="mobile-total-bar-cu">{headline.autoscalingHint}</div>
        )}
        <div className="mobile-total-bar-meta">
          <span>{formatCU(headline.totalCU)}</span>
          <span aria-hidden="true">·</span>
          <Link
            id={billingOpenerId('hours', 'mobile')}
            endIcon="edit"
            accessibleName="Edit running hours"
            onClick={() => edit({ setting: 'hours', source: 'mobile' })}
          >
            {hoursLabel}
          </Link>
          <span aria-hidden="true">·</span>
          <Link
            id={billingOpenerId('rate', 'mobile')}
            endIcon="edit"
            accessibleName="Edit conversion rate"
            onClick={() => edit({ setting: 'rate', source: 'mobile' })}
          >
            {rateLabel}
          </Link>
        </div>
      </div>
      <Button
        design="Emphasized"
        onClick={() =>
          document
            .getElementById(summaryId)
            ?.scrollIntoView({ behavior: 'smooth' })
        }
      >
        Breakdown
      </Button>
    </div>
  );
}
