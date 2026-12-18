import { useAtomValue } from 'jotai';
import { clusterStatsAtom } from '../../state/nodes/clusterStats';
import { additionalMachineSetupState } from '../../state/nodes/machineSetupState';
import { formatCount } from '../../utils/format';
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

// Totals across all worker node pools: what the whole cluster provides, as
// the KPIs of a tile set in the canvas colour so it reads as a summary of the
// pool cards above rather than another pool.
export default function ClusterResources() {
  const stats = useAtomValue(clusterStatsAtom);
  const pools = useAtomValue(additionalMachineSetupState).length + 1;

  return (
    <section
      id="cluster-resources"
      className="cluster-resources"
      aria-labelledby="cluster-resources-title"
    >
      <div className="cluster-resources-head">
        <h4 id="cluster-resources-title" className="section-subheading">
          Cluster Total
        </h4>
        <span className="cluster-resources-caption">
          {pools === 1 ? '1 pool' : `${formatCount(pools)} pools`}
        </span>
      </div>
      <dl>
        {stats.map((stat) => (
          <Stat key={stat.label} {...stat} />
        ))}
      </dl>
    </section>
  );
}
