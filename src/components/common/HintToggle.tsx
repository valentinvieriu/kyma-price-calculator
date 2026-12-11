import { Button } from '@ui5/webcomponents-react';
import './HintToggle.css';

interface Props {
  // What the hint is about, e.g. the field label.
  subject: string;
  open: boolean;
  // Id of the element the button shows and hides. UI5 types it as lowercase,
  // which useId output already is.
  controls: string;
  onToggle: () => void;
}

// Small info button that reveals an explanation on demand, so the page stays
// calm until someone wants the detail.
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
      tooltip={name}
      accessibilityAttributes={{
        expanded: open,
        controls: controls as Lowercase<string>,
      }}
      onClick={onToggle}
    />
  );
}
