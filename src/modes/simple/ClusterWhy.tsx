import Disclosure from '../../components/common/Disclosure';
import config from '../../config.json';
import { formatNumber, plural } from '../../utils/format';
import {
  type ClusterPlan,
  CPU_RESERVE_PERCENT,
  type KymaModules,
  clusterReservedGib,
} from '../../calculatorFunctions/sizing/planCluster';

const MIN_NODES = config.nodeConfig.AutoScalerMin.Min;

// The Istio sidecar proxy's request, per pod in an injected namespace.
const SIDECAR_MIB = 192;

export default function ClusterWhy({
  plan,
  modules,
  cpu,
  note,
}: {
  plan: ClusterPlan;
  modules: KymaModules;
  cpu: boolean;
  note?: string;
}) {
  const dedicated = plan.servicesGib === 0;
  const istio = modules === 'default';
  return (
    <Disclosure className="cluster-why" title="Sizing Notes">
      <ul className="cluster-why-list">
        <li>
          A node is a machine you pay for while it runs. Kyma needs at least{' '}
          {plural(MIN_NODES, 'node')}.
          {dedicated
            ? ` These stay dedicated to Kyma. We allow about ${formatNumber(clusterReservedGib(MIN_NODES, modules), 2)} GiB for its services and system. The application pool starts with at least one node per zone.`
            : ' Your apps share these nodes with Kyma.'}
        </li>
        <li>
          {cpu &&
            `We set aside ${formatNumber(CPU_RESERVE_PERCENT)}% of each node's CPU as a planning allowance. `}
          Each node keeps about {formatNumber(plan.reservedGib, 2)} GiB of
          memory for the system{istio && ' and Istio networking'}.
          {!dedicated &&
            ` Kyma and cluster services use about ${formatNumber(plan.servicesGib, 2)} GiB across all nodes.`}
        </li>
        <li>
          We compare node sizes and counts at normal load.
          {plan.fits
            ? ` The lowest-cost fit we found for the apps is ${plural(plan.nodes, 'node')} with ${formatNumber(plan.vmSize.vcpus)} vCPU and ${formatNumber(plan.vmSize.memoryGib)} GiB each.`
            : ' The requested workload exceeds the largest pool we can size.'}{' '}
          Actual placement depends on scheduling rules.
        </li>
        {istio && (
          <li>
            If you use Istio sidecar injection, allow about{' '}
            {formatNumber(SIDECAR_MIB)} MiB more per instance. This estimate
            excludes sidecars.
          </li>
        )}
        {note && <li>{note}</li>}
      </ul>
    </Disclosure>
  );
}
