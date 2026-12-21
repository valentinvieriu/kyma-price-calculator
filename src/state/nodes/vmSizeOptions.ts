import calculateDefaultVolumeSize from '../../calculatorFunctions/defaultVolumeSize/calculateDefaultVolumeSize';
import { nodeHourlyRate } from '../../calculatorFunctions/rates';
import config from '../../config.json';
import { formatNumber } from '../../utils/format';
import { type MachineSetup, vmSizeLabel } from './machineSetupState';
import {
  provisioningMachine,
  type ProvisioningTarget,
} from './provisioningPlans';

type Machine = Pick<MachineSetup, 'machineType' | 'VMSize'>;
const { MachineTypes } = config.nodeConfig;

const catalog = MachineTypes.flatMap((machineType) =>
  machineType.VMSizeOptions.map((VMSize) => ({ machineType, VMSize })),
).toSorted(
  (a, b) =>
    a.VMSize.vcpus - b.VMSize.vcpus || a.VMSize.memoryGib - b.VMSize.memoryGib,
);

// Keep the scale fixed even in the base pool, where just one family is offered.
export const MAX_MEMORY_PER_VCPU = Math.max(
  ...catalog.map(({ VMSize }) => VMSize.memoryGib / VMSize.vcpus),
);

// A size name is unique within a family. Keep both parts in the option
// identity, independently of the formatted label or the current sort order.
export const machineValue = ({ machineType, VMSize }: Machine) =>
  `${machineType.value} · ${VMSize.value}`;

export const machineRate = ({ machineType, VMSize }: Machine) =>
  `${formatNumber(nodeHourlyRate(VMSize.computeUnits, machineType.multiple))} CU/h`;

// An incompatible selection stays visible after a region change. Replacing
// it automatically would change the user's estimate and shared link.
export function vmSizeOptions(
  isBase: boolean,
  target: ProvisioningTarget | null,
  current?: string,
) {
  return catalog.flatMap((machine) => {
    const { machineType, VMSize } = machine;
    if (isBase && machineType !== MachineTypes[0]) return [];
    const value = machineValue(machine);
    const hardware = target ? provisioningMachine(machine, target) : undefined;
    if (target && !hardware && value !== current) return [];
    const { vcpus, memoryGib } = VMSize;
    const size = vmSizeLabel(machine);
    return {
      machine,
      value,
      label: `${size} · ${machineType.value}`,
      size,
      hardware,
      memoryPerCpu: memoryGib / vcpus,
      rate: machineRate(machine),
      disk: `${formatNumber(calculateDefaultVolumeSize(vcpus, memoryGib))} GiB disk`,
    };
  });
}
export type VMSizeOption = ReturnType<typeof vmSizeOptions>[number];
