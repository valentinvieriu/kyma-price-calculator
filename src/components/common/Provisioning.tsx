import { useState } from 'react';
import { useAtomValue } from 'jotai';
import { Input } from '@ui5/webcomponents-react/Input';
import { MessageStrip } from '@ui5/webcomponents-react/MessageStrip';
import { TextArea } from '@ui5/webcomponents-react/TextArea';
import type { KymaModules } from '../../calculatorFunctions/sizing/planCluster';
import { machineSetupsAtom } from '../../state/costState';
import {
  clusterNameError,
  provisionParameters,
} from '../../state/nodes/poolParameters';
import { PROVISIONING_PLANS } from '../../state/nodes/provisioningPlans';
import {
  guidedModulesAtom,
  provisioningTargetAtom,
} from '../../state/nodes/provisioningState';
import { copyText } from '../../utils/clipboard';
import { useOpenSettings } from '../Settings/SettingsDialog';
import { storageItemsState } from '../../state/storage/storageItems';
import {
  supportsNfs,
  supportsSnapshots,
} from '../../state/nodes/cloudAvailability';
import Button from '../../ui/actions/Button';
import Link from '../../ui/actions/Link';
import Dialog from '../../ui/overlays/Dialog';
import Toast from '../../ui/overlays/Toast';
import Disclosure from './Disclosure';
import Field from './Field';
import HelpLink from './HelpLink';
import './Provisioning.css';

interface Props {
  guided?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

export default function Provisioning({ guided, open, onOpenChange }: Props) {
  const modules = useAtomValue(guidedModulesAtom);
  // Keep the draft when the disclosure unmounts the preview and its controls.
  const [name, setName] = useState('kyma-cluster');
  if (guided && !modules) return null;

  return (
    <Disclosure
      title="Provision This Cluster"
      headerLevel={guided ? 'H2' : 'H3'}
      open={open}
      onOpenChange={onOpenChange}
    >
      <ProvisioningForm name={name} setName={setName} modules={modules} />
    </Disclosure>
  );
}

// Advanced reaches the setup through the Export menu rather than a panel at the
// bottom of the page. The dialog stays mounted so the cluster name survives a
// close, and it is agent-visible only while open (the menu that opens it is
// manual, like the other exports).
export function ProvisioningDialog({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const modules = useAtomValue(guidedModulesAtom);
  const [name, setName] = useState('kyma-cluster');
  return (
    <Dialog
      className="provisioning-dialog"
      headerText="Cluster Setup"
      open={open}
      onClose={onClose}
    >
      <ProvisioningForm name={name} setName={setName} modules={modules} />
    </Dialog>
  );
}

export function ProvisioningForm({
  name,
  setName,
  modules,
}: {
  name: string;
  setName: (name: string) => void;
  modules?: KymaModules;
}) {
  const machines = useAtomValue(machineSetupsAtom);
  const openSettings = useOpenSettings();
  const storage = useAtomValue(storageItemsState);
  const target = useAtomValue(provisioningTargetAtom);
  const [message, setMessage] = useState<string | null>(null);
  const plan = PROVISIONING_PLANS.find(({ value }) => value === target?.plan);
  const result =
    target &&
    provisionParameters(machines, {
      ...target,
      name,
      modules,
    });
  const json = result?.ok ? JSON.stringify(result.parameters, null, 2) : '';
  const nameError = clusterNameError(name);

  const copy = async () => {
    if (!json) return;
    setMessage(
      (await copyText(json))
        ? 'Provisioning JSON copied'
        : 'Select the JSON in the preview and copy it manually',
    );
  };

  return (
    <div className="provisioning kpc-stack">
      <p className="helper">
        Match the plan, region and cluster name in the SAP BTP cockpit. The JSON
        includes Kyma’s default OpenID Connect (OIDC) settings. Paste it into{' '}
        <strong>Additional Parameters → JSON</strong>.{' '}
        <HelpLink docKey="provisioning">Kyma provisioning parameters</HelpLink>
      </p>
      <div className="provisioning-fields">
        <div className="field">
          <span className="caption">Cloud Provider and Region</span>
          <span>
            {target && `${plan?.label} · ${target.region} · `}
            <Link
              accessibleName="Provider Settings"
              onClick={() => openSettings('cloud')}
            >
              {target ? 'Change Location' : 'Choose Provider and Region'}
            </Link>
          </span>
        </div>
        <Field label="Cluster Name" htmlFor="provision-name">
          <Input
            id="provision-name"
            accessibleName="Cluster Name"
            data-agent-hidden
            required
            value={name}
            valueState={nameError ? 'Negative' : 'None'}
            valueStateMessage={nameError && <span>{nameError}</span>}
            onInput={(event) => setName(event.target.value)}
          />
        </Field>
      </div>
      <div className="provisioning-preview" data-agent-hidden>
        <div className="provisioning-actions kpc-inline">
          <strong>Provisioning JSON</strong>
          <Button data-agent-hidden icon="copy" disabled={!json} onClick={copy}>
            Copy JSON
          </Button>
        </div>
        {!result ? (
          <p className="helper">
            Choose a provider and cluster region to prepare the JSON. You can
            keep estimating without them.
          </p>
        ) : result.ok ? (
          <TextArea
            className="provisioning-json"
            accessibleName="Provisioning JSON"
            readonly
            growing
            rows={7}
            growingMaxRows={18}
            value={json}
          />
        ) : (
          <MessageStrip design="Negative" hideCloseButton>
            {result.error}
          </MessageStrip>
        )}
      </div>
      {target &&
        result?.ok &&
        ((storage.nfs.length > 0 && !supportsNfs(target)) ||
          (storage.snapshot.length > 0 && !supportsSnapshots(target))) && (
          <MessageStrip design="Critical" hideCloseButton>
            Cluster JSON only.{' '}
            {storage.nfs.length > 0 &&
              !supportsNfs(target) &&
              'NFS is unavailable here. '}
            {storage.snapshot.length > 0 &&
              !supportsSnapshots(target) &&
              'Snapshots are unavailable here. '}
            Your estimate still includes these items.
          </MessageStrip>
        )}
      {result?.ok && result.parameters.additionalWorkerNodePools && (
        <p className="helper">
          Review <code>haZones</code> for each additional pool before creation.
          Changing availability zones later requires recreating the pool.
          {target?.plan === 'sap-converged-cloud' &&
            result.parameters.additionalWorkerNodePools.some(
              (pool) => pool.haZones,
            ) &&
            ' Confirm three-zone support in the cockpit for SAP Cloud Infrastructure.'}
        </p>
      )}
      <p className="helper">
        {target && (
          <>
            For the btp CLI, use <code>--plan {target.plan}</code> and pass the
            JSON with <code>--parameters</code>.{' '}
          </>
        )}
        Check availability in your subaccount. If your organization uses a
        custom identity provider, replace <code>oidc.list</code> before
        creation. Set up application storage and Redis separately.
      </p>
      <Toast message={message} onClose={() => setMessage(null)} />
    </div>
  );
}
