import type { MachineSetup } from '../../state/nodes/machineSetupState';
import type { ProvisioningTarget } from '../../state/nodes/provisioningPlans';
import {
  machineRate,
  machineValue,
  MAX_MEMORY_PER_VCPU,
  vmSizeOptions,
  type VMSizeOption,
} from '../../state/nodes/vmSizeOptions';
import ComparisonBar from '../../ui/charts/ComparisonBar';
import Select from '../../ui/fields/Select';
import { formatNumber } from '../../utils/format';
import Field from '../common/Field';
import HelpLink from '../common/HelpLink';
import useMediaQuery from '../common/useMediaQuery';
import './MachineField.css';

interface Props {
  id: string;
  poolTitle: string;
  isBase: boolean;
  machine: MachineSetup;
  target: ProvisioningTarget | null;
  updateMachine: (machine: MachineSetup) => void;
}

const alternatives = new Intl.ListFormat('en', { type: 'disjunction' });

function MachineDetails({
  hardware,
  region,
}: {
  hardware: VMSizeOption['hardware'];
  region?: string;
}) {
  if (!region) return 'Choose a cloud provider to see matching processors.';
  if (!hardware)
    return `No match in ${region}. Choose another machine or region to provision this pool.`;

  const {
    name,
    resolvedName,
    series,
    architecture,
    processor,
    models,
    source,
  } = hardware;
  return (
    <>
      <strong>{name}</strong>
      {resolvedName && ` maps to ${resolvedName}`} · {architecture} ·{' '}
      {processor ?? 'SAP does not specify the processor'}
      {models && ` ${alternatives.format(models)}`}.{' '}
      {models && models.length > 1 && 'The exact processor can vary. '}
      <HelpLink href={source}>{`${series} specifications`}</HelpLink>
    </>
  );
}

function MachineOption({
  option,
  region,
  newGroup,
}: {
  option: VMSizeOption;
  region?: string;
  newGroup: boolean;
}) {
  const { machine, size, rate, disk, hardware, memoryPerCpu } = option;
  return (
    <span
      className={`machine-option${newGroup ? ' machine-option-start' : ''}`}
    >
      <span className="machine-option-size">{size}</span>{' '}
      <span className="machine-option-type">
        {machine.machineType.value}
        {hardware &&
          ` · ${[hardware.series, hardware.processor, hardware.architecture].filter(Boolean).join(' · ')}`}
        {region && !hardware && ` · No match in ${region}`}
      </span>{' '}
      <ComparisonBar
        value={memoryPerCpu}
        max={MAX_MEMORY_PER_VCPU}
        label={`${formatNumber(memoryPerCpu)} GiB/vCPU`}
      />{' '}
      <span className="machine-option-rate">{rate}</span>{' '}
      <span className="machine-option-disk">{disk}</span>
    </span>
  );
}

export default function MachineField({
  id,
  poolTitle,
  isBase,
  machine,
  target,
  updateMachine,
}: Props) {
  const narrow = useMediaQuery('(max-width: 28rem)');
  const value = machineValue(machine);
  const options = vmSizeOptions(isBase, target, value);
  const hardware = options.find((option) => option.value === value)?.hardware;
  const fieldId = `${id}-vm-size`;
  const name = `${poolTitle} Machine`;
  return (
    <Field
      label="Machine"
      className="pool-machine"
      htmlFor={fieldId}
      hintSubject={name}
      hint={
        <>
          <MachineDetails hardware={hardware} region={target?.region} />{' '}
          {isBase && 'The base pool uses General Purpose machines. '}
          Bars show RAM per vCPU. Rates are per node per hour.
        </>
      }
      note={
        <>
          {narrow && <span>{machine.machineType.value}</span>}
          <span>
            {machineRate(machine)}
            {target && !hardware && ' · Estimate only'}
          </span>
        </>
      }
    >
      <Select
        id={fieldId}
        accessibleName={name}
        value={value}
        options={options.map((option, index) => ({
          value: option.value,
          label: option.label,
          displayText: narrow ? option.size : option.label,
          content: (
            <MachineOption
              option={option}
              region={target?.region}
              newGroup={
                !isBase &&
                index > 0 &&
                options[index - 1].machine.VMSize.vcpus !==
                  option.machine.VMSize.vcpus
              }
            />
          ),
        }))}
        onChange={(next) => {
          const choice = options.find((item) => item.value === next);
          if (choice) updateMachine({ ...machine, ...choice.machine });
        }}
      />
    </Field>
  );
}
