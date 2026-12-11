import { useAtomValue } from 'jotai';
import { clusterStatsAtom } from '../../state/nodes/clusterStats';
import './ClusterResources.css';

interface StatProps {
  value: string;
  label: string;
  detail?: string;
  critical?: boolean;
}

function Stat({ value, label, detail, critical }: StatProps) {
  return (
    <div className={`cluster-stat${critical ? ' cluster-stat--critical' : ''}`}>
      <dt>{label}</dt>
      <dd className="cluster-stat-value">{value}</dd>
      {detail && <dd className="cluster-stat-detail">{detail}</dd>}
    </div>
  );
}

// Totals across all worker node pools: what the whole cluster provides.
export default function ClusterResources() {
  const stats = useAtomValue(clusterStatsAtom);

  return (
    <section id="cluster-resources" className="cluster-resources">
      <h4 className="section-subheading">Your Cluster</h4>
      <dl>
        {stats.map((stat) => (
          <Stat key={stat.label} {...stat} />
        ))}
      </dl>
    </section>
  );
}
