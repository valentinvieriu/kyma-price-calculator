import { ReactNode, useId, useState } from 'react';
import { Label } from '@ui5/webcomponents-react/Label';
import { FieldContext } from '../../ui/fields/fieldContext';
import HintToggle from './HintToggle';
import './Field.css';

interface Props {
  label: string;
  htmlFor?: string;
  hint?: ReactNode;
  hintSubject?: string;
  // Short, value-dependent remark, always visible.
  note?: ReactNode;
  wide?: boolean;
  // Lets a form lay out its fields (e.g. span columns) without a wrapper.
  className?: string;
  children: ReactNode;
}

// Label above a control, with a hint explaining how the value is billed that
// is shown on demand.
export default function Field({
  label,
  htmlFor,
  hint,
  hintSubject = label,
  note,
  wide,
  className,
  children,
}: Props) {
  const [open, setOpen] = useState(false);
  const hintId = useId();
  const noteId = useId();
  const description =
    [note && noteId, hint && open && hintId].filter(Boolean).join(' ') ||
    undefined;

  return (
    <div
      className={`field${wide ? ' field--wide' : ''}${className ? ` ${className}` : ''}`}
    >
      <div className="field-label">
        <Label for={htmlFor} wrappingType="Normal">
          {label}
        </Label>
        {hint && (
          <HintToggle
            subject={hintSubject}
            open={open}
            controls={hintId}
            onToggle={() => setOpen(!open)}
          />
        )}
      </div>
      <FieldContext value={{ htmlFor, label, description }}>
        {children}
      </FieldContext>
      {note && (
        <div className="field-note" id={noteId}>
          {note}
        </div>
      )}
      {hint && open && (
        <div className="field-hint" id={hintId}>
          {hint}
        </div>
      )}
    </div>
  );
}
