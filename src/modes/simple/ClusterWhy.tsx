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
  title = 'Sizing Notes',
}: {
  plan: ClusterPlan;
  modules: KymaModules;
  cpu: boolean;
  note?: string;
  title?: string;
}) {
  const dedicated = plan.servicesGib === 0;
  const istio = modules === 'default';
  return (
    <Disclosure className="cluster-why" title={title}>
      <ul className="cluster-why-list">
        <li>
          Kyma requires at least {plural(MIN_NODES, 'node')}.
          {dedicated
            ? ` These are dedicated to Kyma (~${formatNumber(clusterReservedGib(MIN_NODES, modules), 2)} GiB reserved for its services). Apps get at least one node per zone on top.`
            : ' Your apps share these nodes with Kyma.'}
        </li>
        <li>
          {cpu &&
            `${formatNumber(CPU_RESERVE_PERCENT)}% of each node's CPU is reserved as a planning buffer. `}
          Each node keeps ~{formatNumber(plan.reservedGib, 2)} GiB for the
          system{istio && ' and Istio'}.
          {!dedicated &&
            ` Kyma services use ~${formatNumber(plan.servicesGib, 2)} GiB across all nodes.`}
        </li>
        <li>
          {plan.fits
            ? `Best fit at normal load: ${plural(plan.nodes, 'node')} × ${formatNumber(plan.vmSize.vcpus)} vCPU / ${formatNumber(plan.vmSize.memoryGib)} GiB.`
            : 'The workload exceeds the largest pool we can size.'}{' '}
          Actual placement depends on scheduling.
        </li>
        {istio && (
          <li>
            Istio sidecar injection adds ~{formatNumber(SIDECAR_MIB)} MiB per
            instance (not included here).
          </li>
        )}
        {note && <li>{note}</li>}
      </ul>
    </Disclosure>
  );
}
