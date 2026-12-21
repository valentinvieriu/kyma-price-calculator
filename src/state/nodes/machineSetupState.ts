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
  maxAutoscaler: number = minAutoscaler,
): MachineSetup {
  const machineType = config.nodeConfig.MachineTypes[0];
  return {
    id,
    machineType,
    VMSize: machineType.VMSizeOptions[0],
    autoscaling: canScaleOut({ minAutoscaler, maxAutoscaler }),
    minAutoscaler,
    maxAutoscaler: Math.max(minAutoscaler, maxAutoscaler),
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
