import { type ReactNode, useLayoutEffect, useRef } from 'react';
import { sourceOf } from '@ui-sdk/core';
import { usePart, usePrimitive } from '@ui-sdk/react/primitive';
import { Bar } from '@ui5/webcomponents-react/Bar';
import {
  Dialog as UI5Dialog,
  type DialogDomRef,
} from '@ui5/webcomponents-react/Dialog';
import useMediaQuery from '../../components/common/useMediaQuery';
import Button from '../actions/Button';
import { isolateDialog } from '../agent/modal';
import { dialog } from './openPrimitive';
import './Dialog.css';

interface Props {
  open: boolean;
  onClose: () => void;
  headerText: string;
  className?: string;
  initialFocus?: string;
  stretch?: boolean;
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
  stretch = false,
  footer,
  children,
  manual,
}: Props) {
  const ref = useRef<DialogDomRef>(null);
  const phone = useMediaQuery('(max-width: 600px)');
  const handle = usePrimitive(dialog, {
    open,
    onOpenChange(next, details) {
      if (next || !open) return details.cancel();
      onClose();
    },
  });
  useLayoutEffect(() => {
    if (open) return isolateDialog(ref.current);
  }, [open]);
  const close = () => handle.api.setOpen(false, sourceOf());
  const modal = (
    <UI5Dialog
      ref={ref}
      className={`kpc-dialog ${className}`}
      headerText={headerText}
      open={open}
      stretch={phone || stretch}
      initialFocus={initialFocus}
      onOpen={({ target }) => {
        // The slotted footer mounts with the dialog. Let UI5 retry its
        // initial target once those children are ready in the top layer.
        if (open && !target.contains(document.activeElement))
          void target.applyFocus();
      }}
      onClose={close}
      data-agent-hidden={manual || !open || undefined}
      footer={
        open && (
          <Bar
            design="Footer"
            endContent={
              <div className="kpc-inline">
                {footer ?? (
                  <Button
                    id={initialFocus}
                    design="Emphasized"
                    onClick={close}
                    data-agent-hidden
                  >
                    Close
                  </Button>
                )}
              </div>
            }
          />
        )
      }
    >
      {open && children}
    </UI5Dialog>
  );
  return usePart(
    handle,
    'root',
    {},
    {
      'aria-label': open ? headerText : undefined,
      render: modal,
    },
    'div',
  );
}
