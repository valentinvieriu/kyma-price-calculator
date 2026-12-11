import { ComponentProps, ReactNode } from 'react';
import { Label, ObjectStatus } from '@ui5/webcomponents-react';
import './HeaderKpi.css';

// One figure in a page header, the same in every mode: a label, the value
// as a large object status, and a caption under it. (The analytical card
// header stays inside cards, where a figure stands alone.)
export default function HeaderKpi({
  id,
  label,
  value,
  caption,
  state,
  showDefaultIcon,
}: {
  // On the element that holds the value, for tests and links.
  id?: string;
  label: string;
  value: ReactNode;
  caption?: ReactNode;
  state?: ComponentProps<typeof ObjectStatus>['state'];
  showDefaultIcon?: boolean;
}) {
  return (
    <div className="header-kpi">
      <Label>{label}</Label>
      <ObjectStatus
        id={id}
        large
        state={state}
        showDefaultIcon={showDefaultIcon}
      >
        {value}
      </ObjectStatus>
      {caption && <Label className="header-kpi-caption">{caption}</Label>}
    </div>
  );
}
