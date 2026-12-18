import { useState } from 'react';
import { useAtomValue } from 'jotai';
import { Tag, Title } from '@ui5/webcomponents-react';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@ui-sdk/react/segmented-control';
import Button from '../../ui/actions/Button';
import Select from '../../ui/fields/Select';
import Disclosure from '../common/Disclosure';
import config from '../../config.json';
import { MachineSetup } from '../../state/nodes/machineSetupState';
import { PoolCosts } from '../../state/costState';
import { effectiveScenarioAtom } from '../../state/scenarioState';
import { timeConsumptionState } from '../../state/additionalConfig/timeConsumptionState';
import { applyConversionRateState } from '../../state/additionalConfig/applyConversionRateState';
import { REQUESTED_SIZE_STEP_GIB } from '../../calculatorFunctions/storageCosts/storageBlocks';
import billedSizeNote from '../../calculatorFunctions/storageCosts/billedSizeNote';
import { poolFormula } from '../../state/nodes/poolFormula';
import { poolHeaderView } from '../../state/nodes/poolHeaderView';
import { SCENARIO_NAMES } from '../../state/nodes/scenarioNames';
import { includedDiskGib } from '../../state/nodes/poolResourceText';
import {
  maxToRemember,
  withMachineType,
  withMinNodes,
  withScalingMode,
  withVMSize,
} from '../../state/nodes/poolTransitions';
import { vmSizeOptions } from '../../state/nodes/vmSizeOptions';
import { formatCU, formatCurrency } from '../../utils/format';
import Field from '../common/Field';
import Formula from '../common/Formula';
import HelpLink from '../common/HelpLink';
import NumberInput from '../common/NumberInput';
import LoadProfileField from './LoadProfileField';
import './PoolPanel.css';

const machineTypes = config.nodeConfig.MachineTypes;
const { AutoScalerMin, AutoScalerMax, AdditionalNodeVolume } =
  config.nodeConfig;

interface Props {
  id: string;
  title: string;
  pool: PoolCosts;
  updateMachine: (machine: MachineSetup) => void;
  // Only additional pools can be removed or change machine type.
  onRemove?: () => void;
  // Off while the pool is the only one: its cost is the section's subtotal.
  showCost?: boolean;
}

export default function PoolPanel({
  id,
  title,
  pool,
  updateMachine,
  onRemove,
  showCost = true,
}: Props) {
  const { machine, scenarios } = pool;
  const isBase = !onRemove;
  const hours = useAtomValue(timeConsumptionState);
  const conversionRate = useAtomValue(applyConversionRateState);
  const scenario = useAtomValue(effectiveScenarioAtom);
  const percent = machine.loadPercent;
  // Autoscaling is the user's choice; whether it has room to scale out is
  // what decides the costs shown.
  const { autoscaling } = machine;
  const scalingMode = autoscaling ? 'autoscaling' : 'fixed';
  const nodesLabel = autoscaling ? 'Minimum Nodes' : 'Nodes';
  // The maximum from before switching to fixed size, so switching back to
  // autoscaling restores it without forcing re-entry.
  const [savedMax, setSavedMax] = useState<number | null>(null);
  const update = (changes: Partial<MachineSetup>) =>
    updateMachine({ ...machine, ...changes });
  const setScalingMode = (mode: 'fixed' | 'autoscaling') => {
    if (mode === 'fixed') setSavedMax(maxToRemember(machine, savedMax));
    updateMachine(
      withScalingMode(machine, mode, { isBase, previousMax: savedMax }),
    );
  };

  const header = poolHeaderView(pool, scenario);
  const canScale = Boolean(header.range);
  const formula = poolFormula(pool, hours, scenario);

  return (
    <section id={id} className="pool" aria-labelledby={`${id}-title`}>
      <div className="pool-header">
        <div className="pool-header-text">
          <div className="pool-header-title">
            <Title id={`${id}-title`} level="H4" size="H6">
              {title}
            </Title>
            <Tag design="Neutral" hideStateIcon>
              {header.machineType}
            </Tag>
          </div>
          <span className="pool-header-summary">{header.summary}</span>
        </div>
        {showCost && (
          <span className="pool-header-cost">
            {formatCurrency(scenarios[scenario].compute * conversionRate)}
            <span className="pool-header-range">
              {canScale
                ? `${scenario === 'estimated' ? '' : `${SCENARIO_NAMES[scenario]} · `}up to ${formatCurrency(scenarios.max.compute * conversionRate)}`
                : formatCU(scenarios[scenario].compute)}
            </span>
          </span>
        )}
        {/* The base pool cannot be deleted. */}
        {onRemove && (
          <Button
            data-agent-hidden
            icon="delete"
            design="Transparent"
            accessibleName={`Delete ${title}`}
            onClick={onRemove}
          >
            Delete
          </Button>
        )}
      </div>
      <div className="pool-content kpc-stack">
        <div className="pool-fields">
          {/* The base pool's type is fixed; its header tag shows it. */}
          {!isBase && (
            <Field label="Machine Type" wide className="pool-field-type">
              <SegmentedControl
                id={`${id}-machine-type`}
                className="kpc-segments pool-machine-type"
                aria-label={`${title} Machine Type`}
                value={machine.machineType.value}
                onValueChange={(next, details) => {
                  const changed = withMachineType(machine, next ?? undefined);
                  if (changed === machine || next === machine.machineType.value)
                    return details.cancel();
                  updateMachine(changed);
                }}
              >
                {machineTypes.map(({ value }) => (
                  <SegmentedControlItem key={value} value={value}>
                    {value}
                  </SegmentedControlItem>
                ))}
              </SegmentedControl>
            </Field>
          )}

          <Field
            label="VM Size"
            htmlFor={`${id}-vm-size`}
            className="pool-field-size"
          >
            <Select
              id={`${id}-vm-size`}
              className="vm-size-select"
              accessibleName={`${title} VM Size`}
              options={vmSizeOptions(machine.machineType)}
              value={machine.VMSize.value}
              onChange={(value) => updateMachine(withVMSize(machine, value))}
            />
          </Field>

          <Field label="Scaling" wide className="pool-field-scaling">
            <SegmentedControl
              id={`${id}-scaling-mode`}
              className="kpc-segments pool-scaling-mode"
              aria-label={`${title} Scaling Mode`}
              value={scalingMode}
              onValueChange={(mode, details) => {
                if (
                  mode === scalingMode ||
                  (mode !== 'fixed' && mode !== 'autoscaling')
                )
                  return details.cancel();
                setScalingMode(mode);
              }}
            >
              <SegmentedControlItem value="fixed">
                Fixed Size
              </SegmentedControlItem>
              <SegmentedControlItem value="autoscaling">
                Autoscaling
              </SegmentedControlItem>
            </SegmentedControl>
          </Field>

          <Field label={nodesLabel} htmlFor={`${id}-nodes`}>
            <NumberInput
              id={`${id}-nodes`}
              accessibleName={`${title} ${nodesLabel}`}
              value={machine.minAutoscaler}
              setValue={(min) => updateMachine(withMinNodes(machine, min))}
              min={isBase ? AutoScalerMin.Min : AutoScalerMin.MinWorkerNodes}
              max={AutoScalerMin.Max}
              step={AutoScalerMin.Step}
              unit="nodes"
            />
          </Field>

          {autoscaling && (
            <Field label="Maximum Nodes" htmlFor={`${id}-max-nodes`}>
              <NumberInput
                id={`${id}-max-nodes`}
                accessibleName={`${title} Maximum Nodes`}
                value={machine.maxAutoscaler}
                setValue={(maxAutoscaler) => update({ maxAutoscaler })}
                min={machine.minAutoscaler}
                max={AutoScalerMax.Max}
                step={AutoScalerMax.Step}
                unit="nodes"
              />
            </Field>
          )}

          {/* A fixed-size pool has no load to estimate. Load follows the node
              counts it scales between, ahead of the disk, for tab order and
              for the wide grid. */}
          {autoscaling && (
            <LoadProfileField
              id={id}
              poolTitle={title}
              percent={percent}
              hours={hours}
              setPercent={(loadPercent) => update({ loadPercent })}
            />
          )}

          <Field
            label="Extra Disk per Node"
            hintSubject={`${title} Extra Disk per Node`}
            htmlFor={`${id}-volume`}
            hint={
              <>
                For container images and logs beyond the included{' '}
                {includedDiskGib(machine)} GiB. Application data goes in
                Storage.{' '}
                <HelpLink docKey="additional-volume">
                  About additional node disk
                </HelpLink>
              </>
            }
            note={billedSizeNote(machine.additionalVolumeGib)}
          >
            <NumberInput
              id={`${id}-volume`}
              accessibleName={`${title} Extra Disk per Node`}
              value={machine.additionalVolumeGib}
              setValue={(additionalVolumeGib) =>
                update({ additionalVolumeGib })
              }
              min={AdditionalNodeVolume.Min}
              max={AdditionalNodeVolume.Max}
              step={AdditionalNodeVolume.Step}
              snapStep={REQUESTED_SIZE_STEP_GIB}
              unit="GiB"
            />
          </Field>
        </div>
        <Disclosure
          title="How This Pool Is Priced"
          accessibleName={`How ${title} Is Priced`}
        >
          <Formula lines={formula} />
        </Disclosure>
      </div>
    </section>
  );
}
