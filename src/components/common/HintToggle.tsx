import Button from '../../ui/actions/Button';
import './HintToggle.css';

interface Props {
  // What the hint is about, e.g. the field label.
  subject: string;
  open: boolean;
  controls: string;
  onToggle: () => void;
}

export default function HintToggle({
  subject,
  open,
  controls,
  onToggle,
}: Props) {
  const name = `About ${subject}`;
  return (
    <Button
      className="hint-toggle"
      design="Transparent"
      icon="hint"
      accessibleName={name}
      compact
      aria-expanded={open ? 'true' : 'false'}
      aria-controls={open ? controls : undefined}
      onClick={onToggle}
    />
  );
}
