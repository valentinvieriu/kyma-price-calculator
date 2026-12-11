import { useAtomValue } from 'jotai';
import { poolCostsAtom } from '../../state/costState';
import ClusterPicture, { densityFor } from '../Cluster/ClusterPicture';
import { planForPool } from '../../calculatorFunctions/sizing/planPools';
import Section from '../common/Section';
import ClusterResources from './ClusterResources';
import './ClusterSection.css';

// What the configured pools add up to: totals, and each pool's nodes drawn
// to scale. Where applications run is up to the cluster, so the picture shows
// only what the system keeps, the Kyma modules and cluster services and the room left.
export default function ClusterSection() {
  const pools = useAtomValue(poolCostsAtom);
  // One scale for every pool: the same density, and heights in proportion to
  // memory across pools, so equal nodes look equal whichever pool they
  // are in. (The pool's size and busy-times maximum are in its panel above,
  // and the totals above cover the cluster's maximum.)
  const density = densityFor(
    Math.max(...pools.map(({ machine }) => machine.maxAutoscaler)),
  );
  const referenceGib = Math.max(
    ...pools.map(({ machine }) => machine.VMSize.memoryGib),
  );

  return (
    <Section
      id="cluster-section"
      title="Cluster"
      description="The nodes of your pools, each as tall as its memory. Hatched is kept by Kubernetes, Istio and the system on every node; Kyma modules and cluster services share the base pool; the rest is free for your applications."
    >
      <ClusterResources />
      {pools.map(({ machine }, index) => {
        const nodes = machine.minAutoscaler;
        const plan = planForPool(machine, nodes, index === 0);
        return (
          <div className="cluster-pool" key={machine.id}>
            <h4 className="section-subheading">
              {index === 0 ? 'Base Pool' : `Additional Pool ${index}`}
            </h4>
            <p className="cluster-pool-caption">
              {index === 0
                ? 'Kyma modules and cluster services run spread across these nodes, beside your applications.'
                : 'Only your applications run here, beside what Kubernetes and Istio keep on every node.'}
            </p>
            <ClusterPicture
              plan={plan}
              names={[]}
              peakNodes={machine.maxAutoscaler}
              legend={index === pools.length - 1}
              density={density}
              referenceGib={referenceGib}
            />
          </div>
        );
      })}
    </Section>
  );
}
