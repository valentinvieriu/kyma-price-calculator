import { Fragment, ReactNode, useState } from 'react';
import { useAtomValue } from 'jotai';
import {
  Button,
  Option,
  Panel,
  SegmentedButton,
  SegmentedButtonItem,
  Select,
  Tag,
  Title,
} from '@ui5/webcomponents-react';
import config from '../../config.json';
import { MachineSetup } from '../../state/nodes/machineSetupState';
import { PoolCosts } from '../../state/costState';
import { effectiveScenarioAtom } from '../../state/scenarioState';
import { timeConsumptionState } from '../../state/additionalConfig/timeConsumptionState';
import { REQUESTED_SIZE_STEP_GIB } from '../../calculatorFunctions/storageCosts/storageBlocks';
import { poolFormula } from '../../state/nodes/poolFormula';
import { poolHeaderView } from '../../state/nodes/poolHeaderView';
import { includedDiskGib } from '../../state/nodes/poolResourceText';
import {
  maxToRemember,
  withMachineType,
  withMinNodes,
  withScalingMode,
  withVMSize,
} from '../../state/nodes/poolTransitions';
import { vmSizeOptions } from '../../state/nodes/vmSizeOptions';
import billedSizeNote from '../../calculatorFunctions/storageCosts/billedSizeNote';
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
}

// Groups a pool's settings by what they decide: the node itself, or how many.
function PoolGroup({
  title,
  action,
  children,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="pool-group" aria-label={title}>
      <div className="pool-group-header">
        <span className="section-subheading">{title}</span>
        {action}
      </div>
      {children}
    </section>
  );
}

export default function PoolPanel({
  id,
  title,
  pool,
  updateMachine,
  onRemove,
}: Props) {
  const { machine } = pool;
  const isBase = !onRemove;
  const hours = useAtomValue(timeConsumptionState);
  const scenario = useAtomValue(effectiveScenarioAtom);
  const percent = machine.loadPercent;
  // Autoscaling is the user's choice; whether it has room to scale out is
  // what decides the costs shown.
  const { autoscaling } = machine;
  // Remember the user's previous maximum when switching to fixed size so
  // switching back to autoscaling restores it without forcing re-entry.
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
  const summaryParts = header.summary.split(' · ');
  const formula = poolFormula(pool, hours, scenario);

  return (
    <Panel
      id={id}
      className="pool-panel"
      headerLevel="H4"
      header={
        <div className="pool-header">
          <div className="pool-header-text">
            <div className="pool-header-title">
              <Title level="H4" size="H5">
                {title}
              </Title>
              <Tag design="Neutral" hideStateIcon>
                {header.machineType}
              </Tag>
            </div>
            <span className="pool-header-summary">
              {summaryParts.map((part, i) => (
                <Fragment key={i}>
                  <span className="pool-header-summary-part">
                    {part}
                    {i < summaryParts.length - 1 && ' ·'}
                  </span>{' '}
                </Fragment>
              ))}
            </span>
          </div>
          <span className="pool-header-cost">
            {header.cost}
            {header.range && (
              <span className="pool-header-range">{header.range}</span>
            )}
          </span>
          {onRemove && (
            <Button
              icon="delete"
              design="Transparent"
              tooltip="Remove worker node pool"
              accessibleName="Remove worker node pool"
              onClick={(e) => {
                e.stopPropagation();
                onRemove();
              }}
            />
          )}
        </div>
      }
    >
      <div className="pool-content">
        <PoolGroup title="Each node">
          <div className="pool-fields">
            {/* The base pool's type is fixed; its header tag shows it. */}
            {!isBase && (
              <Field
                label="Machine type"
                wide
                hint={
                  <>
                    Availability varies by cloud provider, region and zone.{' '}
                    <HelpLink docKey="machine-types">
                      Machine types and availability
                    </HelpLink>
                  </>
                }
              >
                <SegmentedButton
                  id={`${id}-machine-type`}
                  className="pool-machine-type"
                  accessibleName="Machine type"
                  onSelectionChange={(event) =>
                    updateMachine(
                      withMachineType(
                        machine,
                        event.detail.selectedItems[0]?.dataset.value,
                      ),
                    )
                  }
                >
                  {machineTypes.map(({ value }) => (
                    <SegmentedButtonItem
                      key={value}
                      data-value={value}
                      selected={value === machine.machineType.value}
                      tooltip={value}
                      accessibleName={value}
                    >
                      {/* Full names don't fit three-up on phones. */}
                      <span className="machine-type-long">{value}</span>
                      <span className="machine-type-short">
                        {value.split(' ')[0]}
                      </span>
                    </SegmentedButtonItem>
                  ))}
                </SegmentedButton>
              </Field>
            )}

            <Field
              label="VM size"
              htmlFor={`${id}-vm-size`}
              hint={
                <>
                  Kyma modules use part of each node&apos;s capacity.{' '}
                  <HelpLink docKey="module-sizing">Module sizing</HelpLink>
                </>
              }
            >
              <Select
                id={`${id}-vm-size`}
                className="vm-size-select"
                value={machine.VMSize.value}
                onChange={(event) =>
                  updateMachine(
                    withVMSize(machine, event.detail.selectedOption.value),
                  )
                }
              >
                {vmSizeOptions(machine.machineType).map(
                  ({ value, label, additionalText }) => (
                    <Option
                      key={value}
                      value={value}
                      additionalText={additionalText}
                    >
                      {label}
                    </Option>
                  ),
                )}
              </Select>
            </Field>

            <Field
              label="Extra disk per node"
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
        </PoolGroup>

        <PoolGroup
          title="Scaling"
          action={
            <SegmentedButton
              id={`${id}-scaling-mode`}
              className="pool-scaling-mode"
              accessibleName={`${title} scaling mode`}
              onSelectionChange={(event) => {
                const mode = event.detail.selectedItems[0]?.dataset.mode;
                if (mode === 'fixed' || mode === 'autoscaling') {
                  setScalingMode(mode);
                }
              }}
            >
              <SegmentedButtonItem data-mode="fixed" selected={!autoscaling}>
                Fixed size
              </SegmentedButtonItem>
              <SegmentedButtonItem
                data-mode="autoscaling"
                selected={autoscaling}
              >
                Autoscaling
              </SegmentedButtonItem>
            </SegmentedButton>
          }
        >
          <div className="pool-fields">
            <Field
              label={autoscaling ? 'Minimum nodes' : 'Nodes'}
              htmlFor={`${id}-nodes`}
              hint={
                autoscaling ? (
                  <>
                    You always pay for at least this many; scaling up adds
                    node-hours.{' '}
                    <HelpLink docKey="autoscaler-min">
                      How the minimum works
                    </HelpLink>
                  </>
                ) : (
                  <>
                    Fixed node count billed for the full duration. Switch to
                    Autoscaling to model peak load.{' '}
                    <HelpLink docKey="autoscaler-min">
                      How scaling works
                    </HelpLink>
                  </>
                )
              }
            >
              <NumberInput
                id={`${id}-nodes`}
                value={machine.minAutoscaler}
                setValue={(min) => updateMachine(withMinNodes(machine, min))}
                min={isBase ? AutoScalerMin.Min : AutoScalerMin.MinWorkerNodes}
                max={AutoScalerMin.Max}
                step={AutoScalerMin.Step}
                unit="nodes"
              />
            </Field>

            {autoscaling && (
              <>
                <Field
                  label="Maximum nodes"
                  htmlFor={`${id}-max-nodes`}
                  hint={
                    <>
                      The autoscaler adds nodes up to this limit when load
                      grows; each one is billed for the hours it runs.{' '}
                      <HelpLink docKey="autoscaler-max">
                        How the maximum works
                      </HelpLink>
                    </>
                  }
                >
                  <NumberInput
                    id={`${id}-max-nodes`}
                    value={machine.maxAutoscaler}
                    setValue={(maxAutoscaler) => update({ maxAutoscaler })}
                    min={machine.minAutoscaler}
                    max={AutoScalerMax.Max}
                    step={AutoScalerMax.Step}
                    unit="nodes"
                  />
                </Field>

                <LoadProfileField
                  id={id}
                  percent={percent}
                  hours={hours}
                  setPercent={(loadPercent) => update({ loadPercent })}
                />
              </>
            )}
          </div>
        </PoolGroup>
        <Formula lines={formula} />
      </div>
    </Panel>
  );
}
