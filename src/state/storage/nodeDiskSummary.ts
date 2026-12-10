import { formatCount, formatNumber } from '../../utils/format';

interface ClusterSize {
  // Fractional for the estimate.
  nodes: number;
  extraDiskGib: number;
}

export interface NodeDiskSummary {
  // Active scenario, e.g. "128 GiB extra across 4 nodes".
  text: string;
  // Min to max range, only when the extra disk scales with the node count.
  rangeNote: string | null;
}

export function nodeDiskSummary(
  active: ClusterSize,
  sizes: { min: ClusterSize; max: ClusterSize },
): NodeDiskSummary {
  const scalesExtraDisk = sizes.max.extraDiskGib > sizes.min.extraDiskGib;
  return {
    text: `${formatCount(active.extraDiskGib)} GiB extra across ${formatCount(active.nodes)} ${active.nodes === 1 ? 'node' : 'nodes'}`,
    rangeNote: scalesExtraDisk
      ? `${formatNumber(sizes.min.extraDiskGib)}–${formatNumber(sizes.max.extraDiskGib)} GiB between minimum and maximum`
      : null,
  };
}
