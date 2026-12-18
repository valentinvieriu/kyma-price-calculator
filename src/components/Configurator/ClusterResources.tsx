import { useAtomValue } from 'jotai';
import { canScaleAtom } from '../../state/costState';
import {
  clusterLegendAtom,
  clusterStatsAtom,
  SCENARIO_CAPTIONS,
} from '../../state/nodes/clusterStats';
import { additionalMachineSetupState } from '../../state/nodes/machineSetupState';
import { effectiveScenarioAtom } from '../../state/scenarioState';
import { formatCount } from '../../utils/format';
import StatSummary from '../common/StatSummary';

// Totals across all worker node pools: what the whole cluster provides, as a
// summary of the pool cards above rather than another pool. It follows the
// cost scenario chosen in the summary, so its figures match the visible total.
export default function ClusterResources() {
  const stats = useAtomValue(clusterStatsAtom);
  const legend = useAtomValue(clusterLegendAtom);
  const scenario = useAtomValue(effectiveScenarioAtom);
  const canScale = useAtomValue(canScaleAtom);
  const pools = useAtomValue(additionalMachineSetupState).length + 1;
  const poolCount = pools === 1 ? '1 pool' : `${formatCount(pools)} pools`;

  return (
    <StatSummary
      id="cluster-resources"
      title="Cluster Total"
      caption={
        canScale
          ? `${poolCount} · ${SCENARIO_CAPTIONS[scenario]} · Ranges from min to max nodes`
          : poolCount
      }
      stats={stats}
      legend={legend}
    />
  );
}
