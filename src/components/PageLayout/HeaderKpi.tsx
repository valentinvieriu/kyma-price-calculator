import { ComponentProps, ReactNode } from 'react';
import { ObjectStatus } from '@ui5/webcomponents-react';
import { Label } from '@ui5/webcomponents-react/Label';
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
  valueAction,
  children,
  note,
  state,
  showDefaultIcon,
  hero,
  estimate,
}: {
  // On the element that holds the value, for tests and links.
  id?: string;
  // The selected tab can already name the figure.
  label?: string;
  value: ReactNode;
  caption?: ReactNode;
  // Right after the caption, on its line: e.g. a button that copies the figure.
  captionAction?: ReactNode;
  // Beside the value: the one way to see how the figure was reached.
  valueAction?: ReactNode;
  children?: ReactNode;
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
  const status = (
    <ObjectStatus
      id={id}
      className="header-kpi-value"
      large
      state={state}
      showDefaultIcon={showDefaultIcon}
    >
      {value}
    </ObjectStatus>
  );
  const content = (
    <>
      {label && <Label wrappingType="Normal">{label}</Label>}
      {valueAction ? (
        <div className="header-kpi-value-line">
          {status}
          {valueAction}
        </div>
      ) : (
        status
      )}
      {caption && (
        <div className="header-kpi-caption-line">
          <Label wrappingType="Normal">{caption}</Label>
          {captionAction}
        </div>
      )}
      {children}
      {note && <Label wrappingType="Normal">{note}</Label>}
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
