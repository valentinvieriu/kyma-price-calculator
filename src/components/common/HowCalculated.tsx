import { type ReactNode, useId, useState } from 'react';
import { createPortal } from 'react-dom';
import Button from '../../ui/actions/Button';
import Dialog from '../../ui/overlays/Dialog';
import './HowCalculated.css';

interface Props {
  // Names both the trigger and the dialog, with row context for repeats.
  label: string;
  // Room for the cost flow chart beside the equation.
  wide?: boolean;
  children: ReactNode | ((close: () => void) => ReactNode);
}

// Every "how was this calculated" answer opens the same way: an information
// icon right after the figure it explains, then a dialog with the equation.
// Fiori keeps such detail behind the value instead of in the page flow, so the
// prices line up and the explanation is one step away wherever it appears.
export default function HowCalculated({ label, wide, children }: Props) {
  const [open, setOpen] = useState(false);
  const closeId = `how-close-${useId().replace(/[^a-zA-Z0-9-]/g, '')}`;
  const close = () => setOpen(false);

  return (
    <>
      <Button
        design="Transparent"
        icon="information"
        compact
        className="how-calculated"
        accessibleName={label}
        onClick={() => setOpen(true)}
      />
      {/* The trigger often sits inside the figure it explains; a dialog there
          would leave that figure readable behind it, so it mounts at the body
          where the whole page is background. */}
      {createPortal(
        <Dialog
          className={`how-calculated-dialog${wide ? ' how-calculated-dialog--wide' : ''}`}
          open={open}
          headerText={label}
          initialFocus={closeId}
          onClose={close}
        >
          <div className="how-calculated-body kpc-stack">
            {typeof children === 'function' ? children(close) : children}
          </div>
        </Dialog>,
        document.body,
      )}
    </>
  );
}
