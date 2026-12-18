import { useEffect, useEffectEvent } from 'react';
import {
  Toast as Notification,
  ToastAction,
  ToastRegion,
  ToastTitle,
  toast,
} from '@ui-sdk/react/toast';
import '../actions/actions.css';
import '../../components/common/Snackbar.css';

export function Notifications() {
  return (
    <ToastRegion
      className="kpc-notifications"
      align="center"
      side="bottom"
      expanded
      data-agent-hidden
    >
      {({ action }) => (
        <Notification className="snackbar">
          <ToastTitle />
          {action && <ToastAction className="kpc-button snackbar-action" />}
        </Notification>
      )}
    </ToastRegion>
  );
}

interface Props {
  message: string | null;
  onClose: () => void;
  actionText?: string;
  onAction?: () => void;
}

// Keep the caller's current Undo snapshot without restarting the timeout
// whenever a parent renders a fresh callback.
export default function Toast({
  message,
  onClose,
  actionText,
  onAction,
}: Props) {
  const close = useEffectEvent(onClose);
  const act = useEffectEvent(() => onAction?.());
  useEffect(() => {
    if (!message) return;
    let active = true;
    const id = toast(message, {
      duration: actionText ? 6000 : 3000,
      action: actionText
        ? { label: actionText, onAction: () => act() }
        : undefined,
      onDismiss: () => {
        if (active) close();
      },
    });
    return () => {
      active = false;
      toast.dismiss(id);
    };
  }, [message, actionText]);

  return null;
}
