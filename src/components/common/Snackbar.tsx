import { useEffect, useEffectEvent } from 'react';
import { Bar } from '@ui5/webcomponents-react/Bar';
import { Button } from '@ui5/webcomponents-react/Button';
import './Snackbar.css';

interface Props {
  message: string;
  actionText: string;
  onAction: () => void;
  onClose: () => void;
}

// A UI5 Toast is for text only. Keep the time-limited, manual Undo command
// in a floating bar so the action is a keyboard-accessible UI5 button.
export default function Snackbar({
  message,
  actionText,
  onAction,
  onClose,
}: Props) {
  const close = useEffectEvent(onClose);
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => close(), 6000);
    return () => clearTimeout(timer);
  }, [message]);

  return (
    <Bar
      design="FloatingFooter"
      className="kpc-notifications snackbar"
      data-agent-hidden
      startContent={<span role="status">{message}</span>}
      endContent={
        <Button
          design="Transparent"
          onClick={() => {
            onAction();
            onClose();
          }}
        >
          {actionText}
        </Button>
      }
    />
  );
}
