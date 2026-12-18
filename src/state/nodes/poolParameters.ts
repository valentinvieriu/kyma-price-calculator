import { MachineSetup } from './machineSetupState';

// What someone enters for a pool when creating the Kyma runtime, under the
// names its provisioning parameters use.
export const poolParameterRows = (machine: MachineSetup) =>
  [
    ['machineType', 'Machine Type', machine.machineType.value],
    ['vmSize', 'VM Size', machine.VMSize.value],
    ['autoScalerMin', 'Autoscaler Min', String(machine.minAutoscaler)],
    ['autoScalerMax', 'Autoscaler Max', String(machine.maxAutoscaler)],
  ] as const;

// The parameters as text, to paste next to the provisioning form.
export const poolParameterText = (title: string, machine: MachineSetup) =>
  `# ${title}\n${poolParameterRows(machine)
    .map(([key, , value]) => `${key}: ${value}`)
    .join('\n')}`;
