import { useState } from 'react';
import { useAtom, useAtomValue } from 'jotai';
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
import Button from '../../ui/actions/Button';
import Select from '../../ui/fields/Select';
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

function ProvisioningForm({
  name,
  setName,
  modules,
}: {
  name: string;
  setName: (name: string) => void;
  modules?: KymaModules;
}) {
  const machines = useAtomValue(machineSetupsAtom);
  const [target, setTarget] = useAtom(provisioningTargetAtom);
  const [message, setMessage] = useState<string | null>(null);
  const plan = PROVISIONING_PLANS.find(({ value }) => value === target.plan)!;
  const result = provisionParameters(machines, {
    ...target,
    name,
    modules,
  });
  const json = result.ok ? JSON.stringify(result.parameters, null, 2) : '';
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
        <Field label="Kyma Plan" htmlFor="provision-plan">
          <Select
            id="provision-plan"
            accessibleName="Kyma Plan"
            value={plan.value}
            options={PROVISIONING_PLANS}
            onChange={(value) => {
              const next = PROVISIONING_PLANS.find(
                (item) => item.value === value,
              );
              if (next)
                setTarget({ plan: next.value, region: next.regions[0] });
            }}
          />
        </Field>
        <Field label="Cluster Region" htmlFor="provision-region">
          <Select
            id="provision-region"
            accessibleName="Cluster Region"
            value={target.region}
            options={plan.regions.map((value) => ({ value, label: value }))}
            onChange={(region) => setTarget({ ...target, region })}
          />
        </Field>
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
        {result.ok ? (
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
      {result.ok && result.parameters.additionalWorkerNodePools && (
        <p className="helper">
          Review <code>haZones</code> before creation. Additional pools use
          three zones if the machine supports them and the minimum is at least
          three nodes. Otherwise they use one zone. This setting is permanent.
        </p>
      )}
      <p className="helper">
        For the btp CLI, use <code>--plan {target.plan}</code> and pass the JSON
        with <code>--parameters</code>. Check availability in your subaccount.
        If your organization uses a custom identity provider, replace{' '}
        <code>oidc.list</code> before creation. Set up application storage and
        Redis separately.
      </p>
      <Toast message={message} onClose={() => setMessage(null)} />
    </div>
  );
}
