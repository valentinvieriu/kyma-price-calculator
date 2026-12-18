import Toast from '../../ui/overlays/Toast';

interface Props {
  message: string;
  actionText: string;
  onAction: () => void;
  onClose: () => void;
}

export default function Snackbar(props: Props) {
  return <Toast {...props} />;
}
