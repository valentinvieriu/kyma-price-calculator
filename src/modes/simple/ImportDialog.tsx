import { useMemo, useState } from 'react';
import { useSetAtom } from 'jotai';
import { TextArea } from '@ui5/webcomponents-react/TextArea';
import { MessageStrip } from '@ui5/webcomponents-react/MessageStrip';
import Button from '../../ui/actions/Button';
import Dialog from '../../ui/overlays/Dialog';
import { loadProfileLabel } from '../../state/nodes/loadProfiles';
import { formatNumber, plural } from '../../utils/format';
import { memoryLabel } from './guidedChoices';
import { listServices } from './guidedState';
import { importApplicationsAtom } from './guidedActions';
import {
  DICTATION_EXAMPLE,
  IMPORT_PROMPTS,
  suggestApplications,
} from './suggestApplications';

interface Props {
  open: boolean;
  onClose: () => void;
}

export default function ImportDialog({ open, onClose }: Props) {
  const [text, setText] = useState('');
  const apply = useSetAtom(importApplicationsAtom);
  const preview = useMemo(() => suggestApplications(text), [text]);
  const changes = preview?.changes;
  const close = () => {
    setText('');
    onClose();
  };

  return (
    <Dialog
      open={open}
      headerText="Import Applications"
      onClose={close}
      className="guided-import-dialog"
      initialFocus="guided-import-text"
      manual
      footer={
        <>
          <Button
            design="Emphasized"
            disabled={!changes?.apps.length}
            onClick={() => {
              if (changes?.apps.length) apply(changes);
              close();
            }}
          >
            Use These Applications
          </Button>
          <Button design="Transparent" onClick={close}>
            Cancel
          </Button>
        </>
      }
    >
      <div className="guided-import-body">
        <p className="guided-help">
          Describe your apps, paste a Cloud Foundry manifest or{' '}
          <code>cf apps</code> output, or enter a repository URL.
        </p>
        <div
          className="kpc-inline guided-import-prompts"
          role="group"
          aria-label="Try an example"
        >
          <span>Try an example</span>
          {IMPORT_PROMPTS.map(({ label, text: prompt }) => (
            <Button key={label} onClick={() => setText(prompt)}>
              {label}
            </Button>
          ))}
        </div>
        <div className="guided-import-source">
          <TextArea
            id="guided-import-text"
            className="guided-import-text"
            rows={5}
            value={text}
            placeholder="Describe what you run and when it gets busy…"
            accessibleName="Application description, Cloud Foundry configuration or repository URL"
            onInput={(event) => setText(event.target.value)}
          />
          <Button
            icon="microphone"
            design="Transparent"
            title="Insert Sample Dictation"
            accessibleName="Insert Sample Dictation"
            onClick={() => setText(DICTATION_EXAMPLE)}
          />
        </div>
        <p className="guided-help guided-import-notice">
          AI suggestions are simulated locally without opening URLs. Use your
          device’s dictation to speak or tap the microphone for a sample
          transcript.
        </p>
        {preview?.warnings.map((warning) => (
          <MessageStrip
            key={warning}
            design={changes?.apps.length ? 'Critical' : 'Negative'}
            hideCloseButton
          >
            {warning}
          </MessageStrip>
        ))}
        {preview && changes && changes.apps.length > 0 && (
          <section
            aria-label="Proposed applications"
            className="guided-import-preview"
          >
            <div className="guided-import-summary" role="status">
              <strong>{preview.title}</strong>
              <span>
                {plural(changes.apps.length, 'application')}
                {changes.loadPercent !== undefined &&
                  ` · ${loadProfileLabel(changes.loadPercent)}`}
              </span>
            </div>
            <ul>
              {changes.apps.map((app, index) => (
                <li key={index}>
                  <span>
                    {app.name}
                    {app.instances > 1 && ` × ${formatNumber(app.instances)}`}
                  </span>
                  <span>
                    {formatNumber(app.vcpus!, 3)} vCPU ·{' '}
                    {memoryLabel(app.memoryMb)} memory
                    {app.volumeGib &&
                      ` · ${formatNumber(app.volumeGib)} GiB storage`}
                  </span>
                </li>
              ))}
            </ul>
            <p className="guided-help">
              {changes.services.length > 0 &&
                `SAP bills ${listServices(changes.services)} separately. `}
              This replaces your applications
              {changes.loadPercent !== undefined && ', busy times'} and storage.
              You can edit the suggestions in Guided.
            </p>
          </section>
        )}
      </div>
    </Dialog>
  );
}
