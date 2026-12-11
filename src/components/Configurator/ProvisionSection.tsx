import { useState } from 'react';
import { useAtomValue } from 'jotai';
import { copyText } from '../../utils/clipboard';
import { Toast, ToolbarButton } from '@ui5/webcomponents-react';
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
      id="provision-section"
      title="Provision This Cluster"
      description="Enter these when you create the Kyma runtime, in the order of your pools."
      actions={
        <ToolbarButton
          icon="copy"
          design="Transparent"
          overflowPriority="NeverOverflow"
          text="Copy"
          onClick={copy}
        />
      }
    >
      <div className="provision-pools">
        {parameters.map(({ title, rows }) => (
          <div className="provision-pool" key={title}>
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
      <Toast open={toast !== null} onClose={() => setToast(null)}>
        {toast}
      </Toast>
    </Section>
  );
}
