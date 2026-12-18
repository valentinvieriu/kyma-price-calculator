import Disclosure from '../../components/common/Disclosure';
import config from '../../config.json';
import { formatNumber, plural } from '../../utils/format';
import {
  ClusterPlan,
  clusterBandGib,
  KymaModules,
  clusterReservedGib,
} from '../../calculatorFunctions/sizing/planCluster';

const MIN_MACHINES = config.nodeConfig.AutoScalerMin.Min;
// The Istio sidecar proxy's request, per pod in an injected namespace.
const SIDECAR_MIB = 192;
const MIN_SIZE_GIB =
  config.nodeConfig.MachineTypes[0].VMSizeOptions[0].memoryGib;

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

  return (
    <Disclosure className="cluster-why" title="Why This Cluster">
      <ul className="cluster-why-list">
        <li>
          We size the cluster by memory with a minimum of {MIN_MACHINES} nodes.
          Actual placement can vary with CPU requests and scheduling rules.
        </li>
        <li>
          On each {size} GiB node we allow {formatNumber(plan.reservedGib, 2)}{' '}
          GiB for Kubernetes and the system{istio && ', including Istio CNI'}.
          That leaves {formatNumber(plan.allocatableGib, 2)} GiB for pods.
        </li>
        <li>
          We allow about {formatNumber(clusterBandGib(modules), 2)} GiB for Kyma
          modules and cluster services and divide it evenly across the{' '}
          {plural(plan.nodes, 'node')}.
        </li>
        <li>
          That is {formatNumber(clusterReservedGib(plan.nodes, modules), 2)} GiB
          of {formatNumber(plan.memoryGib)} GiB for infrastructure. SAP
          estimates about 40 % on its smallest cluster of {MIN_MACHINES} nodes
          with {MIN_SIZE_GIB} GiB each.
        </li>
        {istio && (
          <li>
            If you use Istio sidecar injection, allow about{' '}
            {formatNumber(SIDECAR_MIB)} MiB more per instance. This estimate
            excludes sidecars.
          </li>
        )}
        <li>
          {plan.fits
            ? `The lowest-cost option we found is ${plural(plan.nodes, 'node')} with ${plan.vmSize.vcpus} vCPU and ${size} GiB each.`
            : 'The requested workload exceeds the largest cluster we can size.'}
        </li>
      </ul>
    </Disclosure>
  );
}
