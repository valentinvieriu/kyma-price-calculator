import calculateDefaultVolumeSize from '../../calculatorFunctions/defaultVolumeSize/calculateDefaultVolumeSize';
import { nodeHourlyRate } from '../../calculatorFunctions/rates';
import { formatNumber } from '../../utils/format';
import { MachineType, vmSizeLabel } from './machineSetupState';

export interface VMSizeOption {
  value: string;
  label: string;
  additionalText: string;
}

// The dropdown entries for a machine type's VM sizes: the size, plus what it
// comes with and what it costs per hour.
export const vmSizeOptions = (machineType: MachineType): VMSizeOption[] =>
  machineType.VMSizeOptions.map((size) => ({
    value: size.value,
    label: vmSizeLabel({ VMSize: size }),
    additionalText: `${calculateDefaultVolumeSize(size.vcpus, size.memoryGib)} GiB disk · ${formatNumber(nodeHourlyRate(size.computeUnits, machineType.multiple))} CU/h`,
  }));
