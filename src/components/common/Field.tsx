import { ReactNode, useId, useState } from 'react';
import {
  Field as FieldRoot,
  FieldDescription,
  FieldLabel,
} from '@ui-sdk/react/field';
import '../../ui/fields/fields.css';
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

  return (
    <FieldRoot
      className={`field${wide ? ' field--wide' : ''}${className ? ` ${className}` : ''}`}
    >
      <div className="field-label">
        <FieldLabel htmlFor={htmlFor}>{label}</FieldLabel>
        {hint && (
          <HintToggle
            subject={hintSubject}
            open={open}
            controls={hintId}
            onToggle={() => setOpen(!open)}
          />
        )}
      </div>
      {children}
      {note && (
        <FieldDescription render={<div />} className="field-note">
          {note}
        </FieldDescription>
      )}
      {hint && open && (
        <FieldDescription render={<div />} className="field-hint" id={hintId}>
          {hint}
        </FieldDescription>
      )}
    </FieldRoot>
  );
}
