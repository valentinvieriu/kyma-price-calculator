import { Toast as UI5Toast } from '@ui5/webcomponents-react/Toast';
import '../../components/common/Snackbar.css';

interface Props {
  message: string | null;
  onClose: () => void;
}

export default function Toast({ message, onClose }: Props) {
  if (!message) return null;
  return (
    <UI5Toast
      key={message}
      className="kpc-notifications"
      open
      data-agent-hidden
      onClose={onClose}
    >
      {message}
    </UI5Toast>
  );
}
