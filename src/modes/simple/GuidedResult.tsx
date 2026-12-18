import { useAtomValue } from 'jotai';
import { Icon, Title } from '@ui5/webcomponents-react';
import Link from '../../ui/actions/Link';
import HelpLink from '../../components/common/HelpLink';
import ProvisionRows from '../../components/common/ProvisionRows';
import { plural } from '../../utils/format';
import {
  CLUSTER_DATA_GIB,
  backingServicesNote,
  GuidedAnswers,
  guidedInSyncAtom,
  guidedPlanAtom,
} from './guidedState';
import { provisionParameters } from './provision';
import { recap } from './guidedRecap';

interface Props {
  answers: GuidedAnswers;
  // Back to the form, at the wizard step that holds the answer.
  onEdit: (step: number) => void;
}

// The page that follows "Review": what was asked, what the price
// covers and what it does not, and where to go next.
export default function GuidedResult({ answers, onEdit }: Props) {
  const plan = useAtomValue(guidedPlanAtom);
  const inSync = useAtomValue(guidedInSyncAtom);

  // Only while the answers still describe the configuration.
  const provision = plan && inSync ? provisionParameters(answers, plan) : null;

  return (
    <div className="guided-summary">
      {provision && plan && (
        <section
          className="guided-card"
          aria-labelledby="guided-provision-title"
        >
          <Title level="H2" size="H4" id="guided-provision-title">
            Provision This Cluster
          </Title>
          <p className="helper guided-provision-intro">
            What you enter when you create the Kyma runtime.
          </p>
          <ProvisionRows
            rows={[
              {
                label: 'Machine Type',
                value: provision.machineType,
                help: (
                  <HelpLink docKey="machine-types">
                    About machine types
                  </HelpLink>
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
        </section>
      )}

      <section className="guided-card" aria-labelledby="guided-recap-title">
        <Title level="H2" size="H4" id="guided-recap-title">
          Your Answers
        </Title>
        <dl className="guided-recap">
          {recap(answers).map(({ section, label, value, none }) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd className={none ? 'guided-recap-none' : undefined}>
                {value}
              </dd>
              <Link
                onClick={() => onEdit(section)}
                accessibleName={`Edit: ${label}`}
              >
                Edit
              </Link>
            </div>
          ))}
        </dl>
      </section>

      <div className="guided-included">
        <section className="guided-card" aria-labelledby="guided-in-title">
          <Title level="H2" size="H4" id="guided-in-title">
            What&apos;s Included
          </Title>
          <ul className="guided-list guided-list--in">
            {plan && (
              <li>
                <Icon name="accept" mode="Decorative" />
                {plural(plan.nodes, 'machine')} (worker nodes) with{' '}
                {plan.vmSize.vcpus} vCPU and {plan.vmSize.memoryGib} GiB RAM
                each
              </li>
            )}
            <li>
              <Icon name="accept" mode="Decorative" />
              {answers.dataGib > 0
                ? `Storage: ${answers.dataGib} GiB for your data, plus the ${CLUSTER_DATA_GIB} GiB the cluster keeps for itself`
                : `Storage: the ${CLUSTER_DATA_GIB} GiB the cluster keeps for itself`}
            </li>
            <li>
              <Icon name="accept" mode="Decorative" />
              The Kyma runtime and its modules
            </li>
          </ul>
        </section>
        <section className="guided-card" aria-labelledby="guided-out-title">
          <Title level="H2" size="H4" id="guided-out-title">
            Not Included
          </Title>
          <ul className="guided-list guided-list--out">
            <li>
              <Icon name="less" mode="Decorative" />
              {backingServicesNote(answers.services)}
            </li>
            <li>
              <Icon name="less" mode="Decorative" />
              Network egress
            </li>
            <li>
              <Icon name="less" mode="Decorative" />
              Support
            </li>
          </ul>
        </section>
      </div>
    </div>
  );
}
