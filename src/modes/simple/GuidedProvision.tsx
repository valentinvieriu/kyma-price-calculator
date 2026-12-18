import { useState } from 'react';
import { useAtomValue } from 'jotai';
import Disclosure from '../../components/common/Disclosure';
import HelpLink from '../../components/common/HelpLink';
import ProvisionRows from '../../components/common/ProvisionRows';
import Button from '../../ui/actions/Button';
import Toast from '../../ui/overlays/Toast';
import { copyText } from '../../utils/clipboard';
import {
  type GuidedAnswers,
  guidedInSyncAtom,
  guidedPlanAtom,
} from './guidedState';
import { provisionParameters, provisionText } from './provision';

export default function GuidedProvision({
  answers,
}: {
  answers: GuidedAnswers;
}) {
  const plan = useAtomValue(guidedPlanAtom);
  const inSync = useAtomValue(guidedInSyncAtom);
  const [message, setMessage] = useState<string | null>(null);
  if (!plan || !inSync) return null;

  const provision = provisionParameters(answers, plan);
  const copy = async () => {
    const copied = await copyText(provisionText(answers, provision));
    setMessage(
      copied
        ? 'Parameters copied'
        : 'Select the parameters on the page to copy them',
    );
  };

  return (
    <Disclosure title="Provision This Cluster">
      <ProvisionRows
        rows={[
          {
            label: 'Machine Type',
            value: provision.machineType,
            help: (
              <HelpLink docKey="machine-types">About machine types</HelpLink>
            ),
          },
          {
            label: 'VM Size',
            value: provision.vmSize,
            note: `${plan.vmSize.vcpus} vCPU · ${plan.vmSize.memoryGib} GiB RAM`,
          },
          {
            label: 'Autoscaler Min',
            value: provision.autoScalerMin,
            help: (
              <HelpLink docKey="autoscaler-min">About the minimum</HelpLink>
            ),
          },
          {
            label: 'Autoscaler Max',
            value: provision.autoScalerMax,
            help: (
              <HelpLink docKey="autoscaler-max">About the maximum</HelpLink>
            ),
          },
          ...(answers.modules === 'minimal'
            ? [{ label: 'Modules', value: 'SAP BTP Operator Only' }]
            : []),
          ...(answers.dataGib > 0
            ? [
                {
                  label: 'Storage',
                  value: `${answers.dataGib} GiB for your data`,
                },
              ]
            : []),
        ]}
      />
      <Button
        className="guided-copy"
        icon="copy"
        design="Transparent"
        onClick={copy}
        data-agent-hidden
      >
        Copy Parameters
      </Button>
      <Toast message={message} onClose={() => setMessage(null)} />
    </Disclosure>
  );
}
