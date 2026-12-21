import { atom } from 'jotai';
import config from '../../config.json';
import { formatNumber } from '../../utils/format';

export interface MachineType {
  value: string;
  multiple: number;
  VMSizeOptions: VMSize[];
}

export interface VMSize {
  value: string;
  computeUnits: number;
  vcpus: number;
  memoryGib: number;
}

export interface MachineSetup {
  id: string;
  // The base pool is managed by Kyma. Older estimates did not record placement.
  haZones?: boolean;
  machineType: MachineType;
  // Kept for shared links. Older links can carry true with equal bounds.
  // Use canScaleOut for the effective mode.
  autoscaling: boolean;
  minAutoscaler: number;
  // Upper bound the autoscaler may add nodes up to, never below the minimum.
  maxAutoscaler: number;
  // Share of the running hours, in percent, the pool spends at its maximum.
  loadPercent: number;
  VMSize: VMSize;
  additionalVolumeGib: number;
}

// Whether the autoscaler has room to add nodes. The one place that defines it:
// costs, exports and labels all read this, not min and max.
export const canScaleOut = ({
  minAutoscaler,
  maxAutoscaler,
}: Pick<MachineSetup, 'minAutoscaler' | 'maxAutoscaler'>) =>
  maxAutoscaler > minAutoscaler;

const { AutoScalerMin, AutoScalerMax } = config.nodeConfig;
export const minimumNodes = (base: boolean, haZones?: boolean) =>
  base || haZones ? AutoScalerMin.Min : AutoScalerMin.MinWorkerNodes;

export const minimumMaxNodes = (nodes: number) =>
  Math.max(AutoScalerMax.MinWorkerNodes, nodes);

export function nodeRangeError(
  base: boolean,
  haZones: boolean | undefined,
  min: number,
  max: number,
) {
  const floor = minimumNodes(base, haZones);
  if (!Number.isInteger(min) || min < floor || min > AutoScalerMin.Max)
    return `Minimum nodes must be a whole number from ${formatNumber(floor)} to ${formatNumber(AutoScalerMin.Max)}${haZones ? ' for three zones' : ''}.`;
  if (
    !Number.isInteger(max) ||
    max < minimumMaxNodes(min) ||
    max > AutoScalerMax.Max
  )
    return `Maximum nodes must be a whole number from ${formatNumber(minimumMaxNodes(min))} to ${formatNumber(AutoScalerMax.Max)}.`;
}

export const vmSizeLabel = ({ VMSize }: Pick<MachineSetup, 'VMSize'>) =>
  `${VMSize.vcpus} vCPU · ${VMSize.memoryGib} GiB RAM`;

export function extraDiskError(gib: number) {
  const { Min, Max } = config.nodeConfig.AdditionalNodeVolume;
  if (!Number.isInteger(gib) || gib < Min || gib > Max)
    return `Extra disk per node must be a whole number from ${formatNumber(Min)} to ${formatNumber(Max)} GiB.`;
}

export function createMachineSetup(
  id: string,
  minAutoscaler: number,
  maximum: number = minAutoscaler,
): MachineSetup {
  const machineType = config.nodeConfig.MachineTypes[0];
  const maxAutoscaler = Math.max(minimumMaxNodes(minAutoscaler), maximum);
  return {
    id,
    machineType,
    VMSize: machineType.VMSizeOptions[0],
    autoscaling: canScaleOut({ minAutoscaler, maxAutoscaler }),
    minAutoscaler,
    maxAutoscaler,
    loadPercent: config.TimeAtMax.Default,
    additionalVolumeGib: config.nodeConfig.AdditionalNodeVolume.Default,
  };
}

export const baseMachineSetupState = atom<MachineSetup>(
  createMachineSetup(
    'base',
    config.nodeConfig.AutoScalerMin.Default,
    config.nodeConfig.AutoScalerMax.Default,
  ),
);
baseMachineSetupState.debugLabel = 'baseMachineSetupState';

export const additionalMachineSetupState = atom<MachineSetup[]>([]);
additionalMachineSetupState.debugLabel = 'additionalMachineSetupState';
