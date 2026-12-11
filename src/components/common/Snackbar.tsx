import { useEffect } from 'react';
import { Button } from '@ui5/webcomponents-react';
import './Snackbar.css';

interface Props {
  message: string;
  actionText: string;
  onAction: () => void;
  onClose: () => void;
}

// UI5's Toast has no buttons, so an undoable action needs its own. Hides
// itself after a while; the action closes it too.
export default function Snackbar({
  message,
  actionText,
  onAction,
  onClose,
}: Props) {
  useEffect(() => {
    const timer = setTimeout(onClose, 6000);
    return () => clearTimeout(timer);
  }, [onClose]);

  return (
    <div className="snackbar" role="status">
      <span>{message}</span>
      <Button
        design="Transparent"
        className="snackbar-action"
        onClick={() => {
          onAction();
          onClose();
        }}
      >
        {actionText}
      </Button>
    </div>
  );
}
