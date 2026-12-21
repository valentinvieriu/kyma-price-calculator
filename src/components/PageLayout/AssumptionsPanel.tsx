import { ANCHORS } from '../anchors';
import { ReactNode } from 'react';
import { useAtomValue } from 'jotai';
import { Icon, Title } from '@ui5/webcomponents-react';
import Link from '../../ui/actions/Link';
import Disclosure from '../common/Disclosure';
import config from '../../config.json';
import { STORAGE_BLOCK_SIZE_GIB } from '../../calculatorFunctions/storageCosts/storageBlocks';
import {
  FREE_STORAGE_GIB,
  blockRoundingExample,
} from '../../calculatorFunctions/storageCosts/storageRowView';
import { useOpenSettings } from '../Settings/SettingsDialog';
import HelpLink from '../common/HelpLink';
import { modeAtom } from '../../state/modeState';
import { RESOURCE_ICONS } from '../../state/breakdown/kindIdentity';
import './AssumptionsPanel.css';

const FREE_GIB = FREE_STORAGE_GIB;
const ROUNDING = blockRoundingExample();

function PricingLink() {
  const openSettings = useOpenSettings();
  return <Link onClick={() => openSettings('pricing')}>Pricing Settings</Link>;
}

function PricingNote() {
  const mode = useAtomValue(modeAtom);
  return (
    <>
      The price per CU is what you pay in {config.CurrencyCode} for one Capacity
      Unit.
      {mode === 'advanced' && (
        <>
          {' '}
          Change the running hours and price per CU in <PricingLink />.
        </>
      )}
    </>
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
        A full month is {config.TimeConsumption.Default} hours. Use fewer
        running hours for clusters that run only part of the month.
      </>,
      <PricingNote key="pricing" />,
    ],
  },
  {
    icon: RESOURCE_ICONS.vcpu,
    title: 'Machines and Processors',
    items: [
      <>
        The <HelpLink docKey="machine-types">base pool</HelpLink> uses General
        Purpose machines. Other families are available in{' '}
        <HelpLink docKey="additional-machine-types">additional pools</HelpLink>{' '}
        depending on the provider, <HelpLink docKey="regions">region</HelpLink>{' '}
        and availability zone.
      </>,
      <>
        The bars compare GiB of RAM per vCPU. Equal vCPU counts can give
        different performance. Compare processors and benchmark your workload
        before choosing a machine.
      </>,
      <>
        Processor details reflect the published machine series. The exact chip
        can vary, and SAP may change the underlying series during maintenance.
        Hourly rates are estimates for one node.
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
      <>EU Access landscapes are available at the same price.</>,
    ],
  },
];

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

// The groups of notes, without a container: the panel of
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
    </>
  );
}

export default function AssumptionsPanel({ open, onOpenChange }: Props) {
  // UI5 owns the header's focus and keys. The summary jump needs a focusable
  // document destination, without adding another Tab stop.
  return (
    <section
      id={ANCHORS.assumptions}
      tabIndex={-1}
      className="assumptions"
      aria-label="Assumptions and Notes"
    >
      <Disclosure
        title="Assumptions and Notes"
        headerLevel="H3"
        open={open}
        onOpenChange={onOpenChange}
      >
        <AssumptionsContent />
      </Disclosure>
    </section>
  );
}
