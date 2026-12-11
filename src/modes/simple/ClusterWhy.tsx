import { useState } from 'react';
import { Panel } from '@ui5/webcomponents-react';
import config from '../../config.json';
import { formatNumber, plural } from '../../utils/format';
import {
  ClusterPlan,
  clusterBandGib,
  KymaModules,
  clusterReservedGib,
} from '../../calculatorFunctions/sizing/planCluster';
import '../../components/common/Disclosure.css';

const MIN_MACHINES = config.nodeConfig.AutoScalerMin.Min;
// The Istio sidecar proxy's request, per pod in an injected namespace.
const SIDECAR_MIB = 192;
// The minimum cluster: how much of its memory is kept for the infrastructure.
const MIN_SIZE_GIB =
  config.nodeConfig.MachineTypes[0].VMSizeOptions[0].memoryGib;
const MIN_RESERVED_SHARE =
  clusterReservedGib(MIN_MACHINES, 'default') / (MIN_MACHINES * MIN_SIZE_GIB);

// The rules behind the picture in plain words, with the numbers of this
// cluster, so the sizing can be checked instead of trusted.
export default function ClusterWhy({
  plan,
  modules = 'default',
}: {
  plan: ClusterPlan;
  modules?: KymaModules;
}) {
  const size = plan.vmSize.memoryGib;
  const istio = modules === 'default';
  const [collapsed, setCollapsed] = useState(true);

  return (
    <Panel
      collapsed={collapsed}
      noAnimation
      accessibleName="Why This Cluster"
      onToggle={(event) => setCollapsed(event.target.collapsed)}
      className="cluster-why disclosure"
      header={
        <button
          type="button"
          className="disclosure-title"
          aria-expanded={!collapsed}
          onClick={() => setCollapsed(!collapsed)}
        >
          Why This Cluster
        </button>
      }
    >
      <ul className="cluster-why-list">
        <li>
          Sized by memory, the way Cloud Foundry sizes applications. CPU follows
          the machine size.
        </li>
        <li>
          Each {size} GiB machine keeps {formatNumber(plan.reservedGib, 2)} GiB
          for Kubernetes and the system
          {istio && ', Istio CNI included'}, leaving{' '}
          {formatNumber(plan.allocatableGib, 2)} GiB for pods.
        </li>
        <li>
          Kyma&apos;s modules and the cluster services take about{' '}
          {formatNumber(clusterBandGib(modules), 2)} GiB in total, spread across
          the {plan.nodes} machines, on top of your applications.
        </li>
        <li>
          That is {formatNumber(clusterReservedGib(plan.nodes, modules), 2)} GiB
          of {formatNumber(plan.memoryGib)} GiB kept for the infrastructure. SAP
          documents roughly 40% reserved on its minimum cluster of{' '}
          {MIN_MACHINES} machines with {MIN_SIZE_GIB} GiB each; the default
          modules keep {formatNumber(MIN_RESERVED_SHARE * 100)}% there.
        </li>
        {istio && (
          <li>
            Applications in namespaces with Istio sidecar injection need about{' '}
            {formatNumber(SIDECAR_MIB)} MiB more per instance.
          </li>
        )}
        <li>
          Replicas of one application are spread across machines, so one machine
          failing does not take an application down.
        </li>
        <li>
          {MIN_MACHINES} machines is the minimum, for high availability.
          {plan.nodes === MIN_MACHINES &&
            ' This cluster is at the minimum, so there is room to spare.'}
        </li>
        <li>
          {plan.fits
            ? `Of the machine sizes that hold every instance, ${plan.vmSize.vcpus} vCPU and ${size} GiB with ${plural(plan.nodes, 'machine')} is the cheapest.`
            : 'This is the largest cluster there is, and it is still not enough.'}
        </li>
      </ul>
    </Panel>
  );
}
