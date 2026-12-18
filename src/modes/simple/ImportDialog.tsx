import { useMemo, useState } from 'react';
import { TextArea } from '@ui5/webcomponents-react/TextArea';
import { MessageStrip } from '@ui5/webcomponents-react';
import Button from '../../ui/actions/Button';
import Dialog from '../../ui/overlays/Dialog';
import { formatNumber, plural } from '../../utils/format';
import { GuidedApp, listServices } from './guidedState';
import { parseCloudFoundryApps } from './importApps';

interface Props {
  open: boolean;
  onClose: () => void;
  // The applications found, ready to replace the list, and the ids of the
  // backing services they are bound to.
  onUse: (apps: GuidedApp[], services: string[]) => void;
}

// Takes what was copied out of Cloud Foundry and says what it found as it is
// pasted, so nothing replaces the list before it has been seen.
export default function ImportDialog({ open, onClose, onUse }: Props) {
  const [text, setText] = useState('');
  const { apps, services, warnings } = useMemo(
    () => parseCloudFoundryApps(text),
    [text],
  );
  const instances = apps.reduce((sum, app) => sum + app.instances, 0);
  const gib = apps.reduce(
    (sum, app) => sum + (app.instances * app.memoryMb) / 1024,
    0,
  );
  const pasted = text.trim() !== '';

  return (
    <Dialog
      open={open}
      headerText="Paste from Cloud Foundry"
      onClose={onClose}
      className="guided-import-dialog"
      initialFocus="guided-import-text"
      manual
      footer={
        <>
          <Button
            design="Emphasized"
            disabled={apps.length === 0}
            onClick={() => {
              onUse(
                apps.map((app) => ({
                  name: app.name,
                  instances: app.instances,
                  memoryMb: app.memoryMb,
                })),
                services,
              );
              setText('');
            }}
          >
            Use These Applications
          </Button>
          <Button design="Transparent" onClick={onClose}>
            Cancel
          </Button>
        </>
      }
    >
      <div className="guided-import-body">
        <TextArea
          id="guided-import-text"
          className="guided-import-text"
          data-agent-hidden
          rows={9}
          value={text}
          placeholder={
            'applications:\n- name: web\n  instances: 2\n  memory: 1G'
          }
          accessibleName="Your manifest.yml, or the output of cf apps"
          onInput={(event) => setText(event.target.value)}
        />
        <p className="guided-help">
          Paste your manifest.yml, or the output of <code>cf apps</code>.
        </p>
        {pasted && apps.length > 0 && (
          <p className="guided-import-found" role="status">
            Found {plural(apps.length, 'application')},{' '}
            {plural(instances, 'instance')}, {formatNumber(gib, 2)} GiB
            {services.length > 0 &&
              `, and bound services: ${listServices(services)}`}
          </p>
        )}
        {pasted &&
          warnings.map((warning) => (
            <MessageStrip
              key={warning}
              design={apps.length === 0 ? 'Negative' : 'Critical'}
              hideCloseButton
            >
              {warning}
            </MessageStrip>
          ))}
      </div>
    </Dialog>
  );
}
