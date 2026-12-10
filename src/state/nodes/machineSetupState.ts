import { atom } from 'jotai';
import config from '../../config.json';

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
  // Whether the pool may scale out. A fixed-size pool always has
  // maxAutoscaler === minAutoscaler; an autoscaling one may still have no
  // headroom yet (max equal to min) while the user is editing it.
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
