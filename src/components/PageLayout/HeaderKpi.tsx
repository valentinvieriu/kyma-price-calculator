import { ComponentProps, ReactNode } from 'react';
import { ObjectStatus } from '@ui5/webcomponents-react';
import { EstimateOutput } from '../../ui/EstimateOutput';
import './HeaderKpi.css';

// One figure in a page header, the same in every mode: a label, the value
// as a large object status, and a caption under it. (The analytical card
// header stays inside cards, where a figure stands alone.)
export default function HeaderKpi({
  id,
  label,
  value,
  caption,
  captionAction,
  note,
  state,
  showDefaultIcon,
  hero,
  estimate,
}: {
  // On the element that holds the value, for tests and links.
  id?: string;
  label: string;
  value: ReactNode;
  caption?: ReactNode;
  // Right after the caption, on its line: e.g. a button that copies the figure.
  captionAction?: ReactNode;
  // A second caption line under the first.
  note?: ReactNode;
  state?: ComponentProps<typeof ObjectStatus>['state'];
  showDefaultIcon?: boolean;
  // The answer of a card: the value at 2rem instead of the page header's size.
  hero?: boolean;
  // Only the active answer publishes a formatted estimate to the browser.
  estimate?: string;
}) {
  const className = hero ? 'header-kpi header-kpi--hero' : 'header-kpi';
  const content = (
    <>
      <span className="header-kpi-caption">{label}</span>
      <ObjectStatus
        id={id}
        className="header-kpi-value"
        large
        state={state}
        showDefaultIcon={showDefaultIcon}
      >
        {value}
      </ObjectStatus>
      {caption && (
        <div className="header-kpi-caption-line">
          <span className="header-kpi-caption">{caption}</span>
          {captionAction}
        </div>
      )}
      {note && <span className="header-kpi-caption">{note}</span>}
    </>
  );

  return estimate !== undefined ? (
    <EstimateOutput
      className={className}
      aria-label="Current estimate"
      value={estimate}
    >
      {content}
    </EstimateOutput>
  ) : (
    <div className={className}>{content}</div>
  );
}
