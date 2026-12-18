import { atom } from 'jotai';
import config from '../../config.json';
import {
  clusterResources,
  nodeResources,
} from '../../calculatorFunctions/resources/calculateResources';
import {
  type CostPrecision,
  formatAverage,
  formatNumber,
} from '../../utils/format';
import { costPrecisionAtom } from '../displaySettings';
import { CostScenario, machineSetupsAtom, poolCostsAtom } from '../costState';
import { effectiveScenarioAtom } from '../scenarioState';
import { categoryShade } from '../breakdown/categoryColors';
import { RESOURCE_ICONS } from '../breakdown/kindIdentity';
import { EXTRA_DISK_COLOR, poolName, poolStep } from '../breakdown/costLines';
import { StatLegendItem, StatPart, SummaryStat } from '../summaryStat';
import { MachineSetup } from './machineSetupState';

// Matches the Minimum / Estimated / Maximum choice in the cost summary, so the
// card describes the cluster the visible total is billed on.
export const SCENARIO_CAPTIONS: Record<CostScenario, string> = {
  min: 'At minimum',
  estimated: 'At estimated load',
  max: 'At maximum',
};

// What the whole cluster provides in one cost scenario, as the KPIs of the
// "Cluster Total" card. `scenarioNodes` holds each pool's billed node count,
// fractional for the estimate. When some pool can scale out, every tile adds
// the same "min · max" range so the scenario value can be read against it.
// Each tile's bar splits the figure by pool in the pools' colours from the
// cost flow, on a track that runs to the maximum.
export function clusterStats(
  machines: MachineSetup[],
  scenarioNodes: number[],
  nodeLimit: number,
  precision?: CostPrecision,
): SummaryStat[] {
  const min = clusterResources(machines);
  const max = clusterResources(machines, 'max');
  const canScale = max.nodes > min.nodes;
  type Pick = (node: ReturnType<typeof nodeResources>) => number;
  const perPool = (pick: Pick) =>
    machines.map(
      (machine, i) => pick(nodeResources(machine)) * (scenarioNodes[i] ?? 0),
    );
  const total = (pick: Pick) => perPool(pick).reduce((a, b) => a + b, 0);
  const nodes = total((node) => node.nodes);
  const vcpus = total((node) => node.vcpus);
  const memory = total((node) => node.memoryGib);
  const disk = total((node) => node.diskGib);
  // The tile unit already sits next to the value, so the range stays bare to
  // fit on one line.
  const range = (low: number, high: number) =>
    canScale
      ? `min ${formatNumber(low)} · max ${formatNumber(high)}`
      : undefined;
  const parts = (pick: Pick, high: number): StatPart[] | undefined =>
    machines.length > 1 && high > 0
      ? perPool(pick).map((amount, i) => ({
          label: poolName(i),
          color: poolColor(i, machines.length),
          share: Math.min(amount / high, 1),
        }))
      : undefined;
  const value = (num: number) => formatAverage(num, precision);
  const extraDisk = total((node) => node.extraDiskGib);
  // Disk is storage, so its bar stays in the storage hue rather than the pool
  // colours: each pool's included disk, then the extra disk it adds, lighter
  // and in the extra-disk colour of the cost flow. Gaps mark the pools.
  const diskParts =
    (machines.length > 1 || extraDisk > 0) && max.diskGib > 0
      ? machines
          .flatMap((machine, i) => {
            const nodeCount = scenarioNodes[i] ?? 0;
            const { includedDiskGib, extraDiskGib } = nodeResources(machine);
            return [
              {
                label: `${poolName(i)} ${INCLUDED_DISK_LABEL}`,
                color: INCLUDED_DISK_COLOR,
                share: (includedDiskGib * nodeCount) / max.diskGib,
              },
              {
                label: `${poolName(i)} ${EXTRA_DISK_LABEL}`,
                color: EXTRA_DISK_COLOR,
                share: (extraDiskGib * nodeCount) / max.diskGib,
              },
            ];
          })
          .filter(({ share }) => share > 0)
      : undefined;
  const critical = min.nodes > nodeLimit;

  return [
    {
      label: 'Nodes',
      glyph: RESOURCE_ICONS.nodes,
      value: value(nodes),
      detail: critical
        ? `over the ${formatNumber(nodeLimit)} node limit`
        : range(min.nodes, max.nodes),
      critical,
      parts: parts((node) => node.nodes, max.nodes),
    },
    {
      label: 'vCPU',
      glyph: RESOURCE_ICONS.vcpu,
      value: value(vcpus),
      detail: range(min.vcpus, max.vcpus),
      parts: parts((node) => node.vcpus, max.vcpus),
    },
    {
      label: 'RAM',
      glyph: RESOURCE_ICONS.ram,
      value: value(memory),
      unit: 'GiB',
      detail: range(min.memoryGib, max.memoryGib),
      parts: parts((node) => node.memoryGib, max.memoryGib),
    },
    {
      label: 'Disk',
      glyph: RESOURCE_ICONS.disk,
      value: value(disk),
      unit: 'GiB',
      detail:
        range(min.diskGib, max.diskGib) ??
        (extraDisk > 0
          ? `incl. ${formatNumber(extraDisk)} GiB extra`
          : 'included with the nodes'),
      parts: diskParts,
    },
  ];
}

// The same shade as the pool's node in the cost flow.
export const poolColor = (index: number, count: number) =>
  categoryShade('nodes', poolStep(index, count));

const INCLUDED_DISK_LABEL = 'Included Disk';
const EXTRA_DISK_LABEL = 'Extra Node Disk';
// The darkest storage shade, so the extra disk reads as the lighter addition.
const INCLUDED_DISK_COLOR = categoryShade('storage', poolStep(0, 4));

// Names the colours of the tile bars: each pool with its nodes in the
// scenario, then the two storage shades of the disk bar.
export function clusterLegend(
  scenarioNodes: number[],
  disk: { includedGib: number; extraGib: number } = {
    includedGib: 0,
    extraGib: 0,
  },
  precision?: CostPrecision,
): StatLegendItem[] {
  const pools = scenarioNodes.map((nodes, i) => ({
    label: poolName(i),
    color: poolColor(i, scenarioNodes.length),
    detail: `${formatAverage(nodes, precision)} ${nodes === 1 ? 'node' : 'nodes'}`,
  }));
  const gib = (amount: number) => `${formatAverage(amount, precision)} GiB`;
  const diskItems = [
    {
      label: INCLUDED_DISK_LABEL,
      color: INCLUDED_DISK_COLOR,
      detail: `${gib(disk.includedGib)}, in the node price`,
      amount: disk.includedGib,
    },
    {
      label: EXTRA_DISK_LABEL,
      color: EXTRA_DISK_COLOR,
      detail: `${gib(disk.extraGib)}, billed as storage`,
      amount: disk.extraGib,
    },
  ]
    .filter(({ amount }) => amount > 0)
    .map(({ amount: _, ...item }) => item);
  return [...pools, ...diskItems];
}

export const clusterLegendAtom = atom<StatLegendItem[]>((get) => {
  const scenario = get(effectiveScenarioAtom);
  const nodes = get(poolCostsAtom).map(
    ({ scenarios }) => scenarios[scenario].nodes,
  );
  const disk = get(machineSetupsAtom).reduce(
    (sum, machine, i) => {
      const { includedDiskGib, extraDiskGib } = nodeResources(machine);
      return {
        includedGib: sum.includedGib + includedDiskGib * (nodes[i] ?? 0),
        extraGib: sum.extraGib + extraDiskGib * (nodes[i] ?? 0),
      };
    },
    { includedGib: 0, extraGib: 0 },
  );
  return clusterLegend(nodes, disk, get(costPrecisionAtom));
});
clusterLegendAtom.debugLabel = 'clusterLegendAtom';

export const clusterStatsAtom = atom<SummaryStat[]>((get) => {
  const scenario = get(effectiveScenarioAtom);
  return clusterStats(
    get(machineSetupsAtom),
    get(poolCostsAtom).map(({ scenarios }) => scenarios[scenario].nodes),
    config.nodeConfig.AutoScalerMin.Max,
    get(costPrecisionAtom),
  );
});
clusterStatsAtom.debugLabel = 'clusterStatsAtom';
