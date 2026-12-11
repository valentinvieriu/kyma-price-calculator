import { ANCHORS } from '../anchors';
import { ReactNode } from 'react';
import { useAtomValue } from 'jotai';
import { Icon, Link, Panel, Title } from '@ui5/webcomponents-react';
import config from '../../config.json';
import { STORAGE_BLOCK_SIZE_GIB } from '../../calculatorFunctions/storageCosts/storageBlocks';
import {
  FREE_STORAGE_GIB,
  blockRoundingExample,
} from '../../calculatorFunctions/storageCosts/storageRowView';
import scrollToElement from '../../utils/scrollTo';
import HelpLink from '../common/HelpLink';
import { modeAtom } from '../../state/modeState';
import './AssumptionsPanel.css';

const FREE_GIB = FREE_STORAGE_GIB;
const ROUNDING = blockRoundingExample();

// Jumps to the field of a billing assumption. Only the advanced mode has
// those fields; elsewhere the text stays plain.
const BILLING_INPUTS = { hours: 'hours-input', rate: 'conversion-rate-input' };

function SettingLink({
  setting,
  children,
}: {
  setting: keyof typeof BILLING_INPUTS;
  children: string;
}) {
  const mode = useAtomValue(modeAtom);
  if (mode !== 'advanced') return children;

  return (
    <Link
      onClick={() => {
        scrollToElement('billing-section', { block: 'center' });
        document.getElementById(BILLING_INPUTS[setting])?.focus();
      }}
    >
      {children}
    </Link>
  );
}

interface Group {
  icon: string;
  title: string;
  items: ReactNode[];
}

const groups: Group[] = [
  {
    icon: 'money-bills',
    title: 'How You Are Billed',
    items: [
      <>
        Usage is metered every hour in Capacity Units (CU), starting once the
        Kyma environment has been created.
      </>,
      <>
        A full month is {config.TimeConsumption.Default} hours. Lower the{' '}
        <SettingLink setting="hours">running hours</SettingLink> for clusters
        that don't run the whole month, or to price a shorter period.
      </>,
      <>
        The <SettingLink setting="rate">conversion rate</SettingLink> turns CU
        into {config.CurrencyCode} and reflects your discount, if any.
      </>,
    ],
  },
  {
    icon: 'line-chart',
    title: 'Autoscaling',
    items: [
      <>
        Each pool runs between its minimum and maximum nodes. You always pay for
        the minimum; every node the autoscaler adds is billed for the hours it
        runs, including its extra disk.
      </>,
      <>
        The estimate assumes each pool spends a share of the running hours at
        its maximum, set as the pool&apos;s estimated load. The default is
        steady: no time at maximum, so the estimate equals the minimum. Daily
        peaks, for example, is 12 % of the running hours at maximum, about 4
        hours a day on weekdays over a month.
      </>,
      <>
        The maximum shows the bill if every pool runs at its maximum for all
        running hours.
      </>,
      <>
        Read how <HelpLink docKey="autoscaler-max">the autoscaler</HelpLink>{' '}
        decides, and how to{' '}
        <HelpLink docKey="workload-assignment">
          assign workloads to pools
        </HelpLink>
        .
      </>,
    ],
  },
  {
    icon: 'database',
    title: 'Storage',
    items: [
      <>
        The first {FREE_GIB} GiB are included at no cost. They hold the
        cluster's operational data.
      </>,
      <>
        Storage is provisioned in {STORAGE_BLOCK_SIZE_GIB} GiB blocks, and a
        partly used block counts as a full one: a volume claim of{' '}
        {ROUNDING.from}–{ROUNDING.to} GiB uses two blocks.
      </>,
      <>
        Some Kyma modules create their own volumes. These are billed as
        additional storage.
      </>,
    ],
  },
  {
    icon: 'performance',
    title: "What the Estimate Doesn't Cover",
    items: [
      <>
        Every managed Kyma module runs in your cluster and uses part of its
        capacity. Size your nodes with{' '}
        <HelpLink docKey="module-sizing">Module Sizing</HelpLink> in mind.
      </>,
      <>
        Real consumption grows with how you use the cluster, for example the
        number and complexity of deployments, connected systems and traffic
        through the API Gateway.
      </>,
    ],
  },
  {
    icon: 'globe',
    title: 'Limits and Availability',
    items: [
      <>
        A cluster runs at most {config.nodeConfig.AutoScalerMin.Max} virtual
        machines in total, across the base pool and all additional pools.
      </>,
      <>
        Machine types other than General Purpose are not available with every
        cloud provider, region, VM size or availability zone. Check{' '}
        <HelpLink docKey="regions">Kyma regions</HelpLink> and{' '}
        <HelpLink docKey="machine-types">machine types</HelpLink>.
      </>,
      <>EU Access landscapes are available at the same price.</>,
    ],
  },
];

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

// The groups of notes and the disclaimer, without a container: the panel of
// the advanced mode and the assumptions section of the explanation wrap them.
export function AssumptionsContent() {
  return (
    <>
      <div className="assumptions-groups">
        {groups.map(({ icon, title, items }) => (
          <section key={title} className="assumptions-group">
            <div className="assumptions-group-title">
              <Icon name={icon} mode="Decorative" />
              <Title level="H4" size="H6">
                {title}
              </Title>
            </div>
            <ul>
              {items.map((item, index) => (
                <li key={index}>{item}</li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      <p className="assumptions-disclaimer">
        This estimator is a free tool. It estimates the Capacity Units and{' '}
        {config.CurrencyCode} for Kyma runtime service on SAP platform based on
        the assumptions above. Actual pricing and consumption for your specific
        use may vary.
      </p>
    </>
  );
}

export default function AssumptionsPanel({ open, onOpenChange }: Props) {
  return (
    <Panel
      id={ANCHORS.assumptions}
      className="assumptions"
      headerText="Assumptions and Notes"
      headerLevel="H3"
      collapsed={!open}
      noAnimation
      onToggle={(event) => onOpenChange(!event.target.collapsed)}
    >
      <AssumptionsContent />
    </Panel>
  );
}
