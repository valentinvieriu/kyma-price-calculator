import { ReactNode, useId, useState } from 'react';
import { Title } from '@ui5/webcomponents-react';
import { Label } from '@ui5/webcomponents-react/Label';
import Button from '../../ui/actions/Button';
import HintToggle from './HintToggle';
import KindBadge from './KindBadge';
import type { KindIdentity } from '../../state/breakdown/kindIdentity';
import './ItemGroup.css';

interface GroupProps {
  id: string;
  title: string;
  // Icon and chart colour of the kind, before the title.
  identity: KindIdentity;
  // How the items are used, e.g. "Attached to one node at a time".
  summary: ReactNode;
  // Behind an info button next to the title.
  description?: ReactNode;
  // The group's subtotal, formatted; in the pool header's cost column.
  // Left out while fewer than two rows are priced: one row's cost is the
  // answer, as a lone pool shows no header price.
  cost?: string;
  addLabel: string;
  // Accessible name of Add when the visible label is shorter.
  addName?: string;
  addId: string;
  canAdd: boolean;
  // Said under Add once the limit is reached.
  limitNote?: string;
  onAdd: () => void;
  // Said while there are no rows.
  emptyText?: string;
  // The rows, or nothing to show the empty text.
  children?: ReactNode;
  empty?: boolean;
}

// A list of priced items, drawn like a pool: a card whose header has the
// title on the left and the subtotal in the same cost column as the pools,
// one row per item, and Add where the next row will appear.
export function ItemGroup({
  id,
  title,
  identity,
  summary,
  description,
  cost,
  addLabel,
  addName,
  addId,
  canAdd,
  limitNote,
  onAdd,
  emptyText,
  children,
  empty = false,
}: GroupProps) {
  const [open, setOpen] = useState(false);
  const descriptionId = useId();
  const titleId = `${id}-title`;
  return (
    <section id={id} className="item-group" aria-labelledby={titleId}>
      <div className="item-group-header">
        <KindBadge icon={identity.icon} color={identity.color} />
        <div className="item-group-text">
          <span className="item-group-title">
            <Title id={titleId} level="H4" size="H6">
              {title}
            </Title>
            {description && (
              <HintToggle
                subject={title}
                open={open}
                controls={descriptionId}
                onToggle={() => setOpen(!open)}
              />
            )}
          </span>
          <span className="item-group-summary">{summary}</span>
        </div>
        <span className="item-group-cost">{cost}</span>
      </div>
      {description && open && (
        <div className="item-group-description" id={descriptionId}>
          {description}
        </div>
      )}
      <div className="item-group-body">
        {empty ? <p className="item-group-empty">{emptyText}</p> : children}
        <div className="item-group-add">
          <Button
            id={addId}
            icon="add"
            design="Transparent"
            disabled={!canAdd}
            accessibleName={addName}
            onClick={onAdd}
          >
            {addLabel}
          </Button>
          {!canAdd && limitNote && (
            <span className="field-note">{limitNote}</span>
          )}
        </div>
      </div>
    </section>
  );
}

export function ItemList({ children }: { children: ReactNode }) {
  return <ul className="item-list">{children}</ul>;
}

interface RowProps {
  // Visible name, e.g. "Volume 1".
  label: ReactNode;
  // ID of the control, so the label names it.
  htmlFor?: string;
  control: ReactNode;
  // How the cost comes about, e.g. "2 blocks × 0,02 CU/h × 720 h".
  detail?: ReactNode;
  cost: string;
  // A cost that is no charge, e.g. "Included": muted, so bold means money.
  free?: boolean;
  // Absent for a row that cannot be removed; the column stays.
  removeName?: string;
  onRemove?: () => void;
}

// One item on the group's grid: name | control | how it is billed | cost |
// remove. The columns have fixed widths, so rows line up within a group and
// across groups and sections.
export function ItemRow({
  label,
  htmlFor,
  control,
  detail,
  cost,
  free = false,
  removeName,
  onRemove,
}: RowProps) {
  return (
    <li className="item-row">
      {htmlFor ? (
        <Label className="item-row-label" for={htmlFor}>
          {label}
        </Label>
      ) : (
        <span className="item-row-label">{label}</span>
      )}
      <div className="item-row-control">{control}</div>
      <div className="item-row-detail">{detail}</div>
      <span className={`item-row-cost${free ? ' item-row-cost--free' : ''}`}>
        {cost}
      </span>
      <span className="item-row-remove">
        {onRemove && (
          <Button
            icon="delete"
            design="Transparent"
            accessibleName={removeName}
            onClick={onRemove}
          />
        )}
      </span>
    </li>
  );
}
