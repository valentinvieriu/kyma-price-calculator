import { useState } from 'react';
import { ANCHORS } from '../anchors';
import { useAtomValue } from 'jotai';
import { copyText } from '../../utils/clipboard';
import Button from '../../ui/actions/Button';
import Toast from '../../ui/overlays/Toast';
import { poolCostsAtom } from '../../state/costState';
import ProvisionRows from '../common/ProvisionRows';
import Section from '../common/Section';
import './ProvisionSection.css';

// What someone enters when creating the Kyma runtime, under the names its
// provisioning parameters use, for every pool.
export default function ProvisionSection() {
  const pools = useAtomValue(poolCostsAtom);
  const [toast, setToast] = useState<string | null>(null);

  const parameters = pools.map(({ machine }, index) => ({
    id: machine.id,
    title: index === 0 ? 'Base Pool' : `Additional Pool ${index}`,
    rows: [
      ['machineType', 'Machine Type', machine.machineType.value],
      ['vmSize', 'VM Size', machine.VMSize.value],
      ['autoScalerMin', 'Autoscaler Min', String(machine.minAutoscaler)],
      ['autoScalerMax', 'Autoscaler Max', String(machine.maxAutoscaler)],
    ],
  }));
  const text = parameters
    .map(
      ({ title, rows }) =>
        `# ${title}\n${rows.map(([key, , value]) => `${key}: ${value}`).join('\n')}`,
    )
    .join('\n\n');

  const copy = async () => {
    setToast(
      (await copyText(text))
        ? 'Parameters copied'
        : 'Select the parameters and copy them from the page',
    );
  };

  return (
    <Section
      id={ANCHORS.provision}
      title="Provision This Cluster"
      description="Enter these when you create the Kyma runtime, in the order of your pools."
      actions={
        <Button
          data-agent-hidden
          icon="copy"
          design="Transparent"
          accessibleName="Copy Provisioning Parameters"
          onClick={copy}
        >
          Copy
        </Button>
      }
    >
      <div className="provision-pools">
        {parameters.map(({ id, title, rows }) => (
          <div className="provision-pool" key={id}>
            <h4 className="section-subheading">{title}</h4>
            <ProvisionRows
              rows={rows.map(([key, label, value]) => ({
                label,
                value,
                note: key,
              }))}
            />
          </div>
        ))}
      </div>
      <Toast message={toast} onClose={() => setToast(null)} />
    </Section>
  );
}
