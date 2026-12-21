import config from '../../config.json';
import {
  canScaleOut,
  MachineSetup,
  MachineType,
  minimumMaxNodes,
  minimumNodes,
} from './machineSetupState';

const machineTypes: MachineType[] = config.nodeConfig.MachineTypes;

function withNodeRange(
  machine: MachineSetup,
  minAutoscaler: number,
  maximum: number,
): MachineSetup {
  const range = {
    minAutoscaler,
    maxAutoscaler: Math.max(minimumMaxNodes(minAutoscaler), maximum),
  };
  return { ...machine, ...range, autoscaling: canScaleOut(range) };
}

// Equal bounds move together even for older links that saved autoscaling as on.
export const withMinNodes = (
  machine: MachineSetup,
  minimum: number,
  base = false,
): MachineSetup =>
  minimum < minimumNodes(base, machine.haZones)
    ? machine
    : withNodeRange(
        machine,
        minimum,
        canScaleOut(machine) ? machine.maxAutoscaler : minimum,
      );

export function withAvailabilityZones(
  machine: MachineSetup,
  haZones: boolean,
): MachineSetup {
  const next = { ...machine, haZones };
  const floor = minimumNodes(false, haZones);
  return machine.minAutoscaler < floor ? withMinNodes(next, floor) : next;
}

export const withMaxNodes = (
  machine: MachineSetup,
  maximum: number,
): MachineSetup => withNodeRange(machine, machine.minAutoscaler, maximum);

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
