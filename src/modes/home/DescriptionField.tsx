import { TextArea } from '@ui5/webcomponents-react/TextArea';
import Button from '../../ui/actions/Button';
import {
  DICTATION_EXAMPLE,
  IMPORT_PROMPTS,
} from '../simple/suggestApplications';
import './DescriptionField.css';

interface Props {
  value: string;
  onChange: (text: string) => void;
  rows?: number;
}

export default function DescriptionField({
  value,
  onChange,
  rows = 10,
}: Props) {
  return (
    <div className="desc-field">
      <div className="desc-field-toolbar">
        <span className="desc-field-label">Describe Your Applications:</span>
        <div
          className="kpc-inline desc-examples"
          role="group"
          aria-label="Try Examples"
        >
          <span className="desc-field-label">Try Examples:</span>
          {IMPORT_PROMPTS.map(({ label, text }) => (
            <Button key={label} onClick={() => onChange(text)}>
              {label}
            </Button>
          ))}
        </div>
      </div>
      <div className="desc-field-body">
        <TextArea
          className="desc-textarea"
          rows={rows}
          value={value}
          accessibleName="Application description, Cloud Foundry configuration or repository URL"
          onInput={(e) => onChange(e.target.value)}
        />
        <div className="desc-mic">
          <Button
            icon="microphone"
            design="Transparent"
            title="Insert Sample Dictation"
            accessibleName="Insert Sample Dictation"
            onClick={() => onChange(DICTATION_EXAMPLE)}
          />
        </div>
      </div>
    </div>
  );
}
