import { atom } from 'jotai';
import config from '../../config.json';
import { clusterResources } from '../../calculatorFunctions/resources/calculateResources';
import {
  type CostPrecision,
  formatAverage,
  formatNumber,
} from '../../utils/format';
import { costPrecisionAtom } from '../displaySettings';
import { clusterSizeAtom, machineSetupsAtom } from '../costState';
import { MachineSetup } from './machineSetupState';

export interface ClusterStat {
  label: string;
  value: string;
  detail?: string;
  critical?: boolean;
}

// What the whole cluster provides, as the KPIs of the "Cluster Total" card. Ranges
// and "at maximum" details appear only when some pool can scale out.
export function clusterStats(
  machines: MachineSetup[],
  estimatedNodes: number,
  maxNodes: number,
  precision?: CostPrecision,
): ClusterStat[] {
  const resources = clusterResources(machines);
  const atMax = clusterResources(machines, 'max');
  const canScale = atMax.nodes > resources.nodes;
  const upTo = (value: number, unit = '') =>
    canScale ? `up to ${formatNumber(value)}${unit} at maximum` : undefined;

  return [
    {
      label: 'Nodes',
      value: canScale
        ? `${formatNumber(resources.nodes)}–${formatNumber(atMax.nodes)}`
        : formatNumber(resources.nodes),
      detail: canScale
        ? `${formatAverage(estimatedNodes, precision)} estimated · of ${maxNodes} max`
        : `of ${maxNodes} max`,
      critical: resources.nodes > maxNodes,
    },
    {
      label: 'vCPU',
      value: formatNumber(resources.vcpus),
      detail: upTo(atMax.vcpus),
    },
    {
      label: 'RAM',
      value: `${formatNumber(resources.memoryGib)} GiB`,
      detail: upTo(atMax.memoryGib, ' GiB'),
    },
    {
      label: 'Disk',
      value: `${formatNumber(resources.diskGib)} GiB`,
      detail:
        upTo(atMax.diskGib, ' GiB') ??
        (resources.extraDiskGib > 0
          ? `incl. ${formatNumber(resources.extraDiskGib)} GiB extra`
          : 'included with the nodes'),
    },
  ];
}

export const clusterStatsAtom = atom<ClusterStat[]>((get) =>
  clusterStats(
    get(machineSetupsAtom),
    get(clusterSizeAtom).estimated.nodes,
    config.nodeConfig.AutoScalerMin.Max,
    get(costPrecisionAtom),
  ),
);
clusterStatsAtom.debugLabel = 'clusterStatsAtom';
