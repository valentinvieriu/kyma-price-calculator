import type { ReactNode } from 'react';
import {
  Dialog as SdkDialog,
  DialogClose,
  DialogContent,
  DialogTitle,
} from '@ui-sdk/react/dialog';
import { isolateDialog } from '../agent/modal';
import '../actions/actions.css';
import './Dialog.css';

interface Props {
  open: boolean;
  onClose: () => void;
  headerText: string;
  className?: string;
  initialFocus?: string;
  footer?: ReactNode;
  children: ReactNode;
  manual?: boolean;
}

export default function Dialog({
  open,
  onClose,
  headerText,
  className = '',
  initialFocus,
  footer,
  children,
  manual,
}: Props) {
  return (
    <SdkDialog
      open={open}
      onOpenChange={(next, details) => {
        if (next) return details.cancel();
        onClose();
      }}
    >
      <DialogContent
        ref={open ? isolateDialog : undefined}
        className={`kpc-dialog ${className}`}
        initialFocus={initialFocus ? `#${initialFocus}` : undefined}
        data-agent-hidden={manual || undefined}
      >
        <DialogTitle className="kpc-dialog-title">{headerText}</DialogTitle>
        <div className="kpc-dialog-body">{children}</div>
        <div className="kpc-dialog-footer">
          {footer ?? (
            <DialogClose
              id={initialFocus}
              className="kpc-button"
              data-design="Emphasized"
            >
              Close
            </DialogClose>
          )}
        </div>
      </DialogContent>
    </SdkDialog>
  );
}
