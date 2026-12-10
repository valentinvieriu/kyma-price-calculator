import config from '../../config.json';
import { canScaleOut, MachineSetup, MachineType } from './machineSetupState';

const { AutoScalerMax } = config.nodeConfig;
const machineTypes: MachineType[] = config.nodeConfig.MachineTypes;

export type ScalingMode = 'fixed' | 'autoscaling';

interface ScalingContext {
  // The base pool defaults to the configured maximum; others to double.
  isBase: boolean;
  // The maximum the user had before switching to fixed size, if any.
  previousMax: number | null;
}

// Switching to fixed size pins max to min; switching back to autoscaling
// restores the remembered maximum or a sensible default, within [min, Max].
export function withScalingMode(
  machine: MachineSetup,
  mode: ScalingMode,
  { isBase, previousMax }: ScalingContext,
): MachineSetup {
  if (mode === 'fixed') {
    return {
      ...machine,
      autoscaling: false,
      maxAutoscaler: machine.minAutoscaler,
    };
  }
  const fallbackMax = isBase
    ? AutoScalerMax.Default
    : Math.max(machine.minAutoscaler * 2, machine.minAutoscaler + 2);
  const maxAutoscaler = Math.min(
    AutoScalerMax.Max,
    Math.max(machine.minAutoscaler, previousMax ?? fallbackMax),
  );
  return { ...machine, autoscaling: true, maxAutoscaler };
}

// The maximum worth remembering when the pool goes fixed: only one that had
// headroom; otherwise whatever was remembered before stays.
export const maxToRemember = (
  machine: MachineSetup,
  remembered: number | null,
): number | null => (canScaleOut(machine) ? machine.maxAutoscaler : remembered);

// In fixed mode both bounds move together; in autoscaling mode a higher
// minimum pulls the maximum along so max is never below min.
export const withMinNodes = (
  machine: MachineSetup,
  minAutoscaler: number,
): MachineSetup => ({
  ...machine,
  minAutoscaler,
  maxAutoscaler: machine.autoscaling
    ? Math.max(minAutoscaler, machine.maxAutoscaler)
    : minAutoscaler,
});

// VM sizes differ per machine type, so the size resets to the first one.
// Unknown types leave the pool unchanged.
export function withMachineType(
  machine: MachineSetup,
  value: string | undefined,
): MachineSetup {
  const selected = machineTypes.find((type) => type.value === value);
  if (!selected) return machine;
  return {
    ...machine,
    machineType: selected,
    VMSize: selected.VMSizeOptions[0],
  };
}

// Unknown sizes leave the pool unchanged.
export function withVMSize(
  machine: MachineSetup,
  value: string | undefined,
): MachineSetup {
  const selected = machine.machineType.VMSizeOptions.find(
    (size) => size.value === value,
  );
  return selected ? { ...machine, VMSize: selected } : machine;
}
