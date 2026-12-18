import { useState } from 'react';
import { useAtomValue } from 'jotai';
import { sourceOf } from '@ui-sdk/core';
import { usePart, usePrimitive } from '@ui-sdk/react/primitive';
import { Button as UI5Button } from '@ui5/webcomponents-react/Button';
import { Title } from '@ui5/webcomponents-react';
import Menu from '../../ui/overlays/Menu';
import Toast from '../../ui/overlays/Toast';
import { disclosure } from '../../ui/overlays/openPrimitive';
import { copyText } from '../../utils/clipboard';
import { poolParameterText } from '../../state/nodes/poolParameters';
import SegmentedChoice from '../../ui/fields/SegmentedChoice';
import Select from '../../ui/fields/Select';
import HowCalculated from '../common/HowCalculated';
import { CostRangeBlock } from '../Summary/CostRange';
import CostSankey from '../Summary/CostSankey';
import { poolCostLineGroups } from '../../state/breakdown/costLines';
import { CostFlowInput } from '../../state/breakdown/costFlow';
import config from '../../config.json';
import { MachineSetup } from '../../state/nodes/machineSetupState';
import { CostScenario, PoolCosts } from '../../state/costState';
import { effectiveScenarioAtom } from '../../state/scenarioState';
import { timeConsumptionState } from '../../state/additionalConfig/timeConsumptionState';
import { applyConversionRateState } from '../../state/additionalConfig/applyConversionRateState';
import { REQUESTED_SIZE_STEP_GIB } from '../../calculatorFunctions/storageCosts/storageBlocks';
import billedSizeNote from '../../calculatorFunctions/storageCosts/billedSizeNote';
import { poolEquation } from '../../state/nodes/poolEquation';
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
import { formatCurrency } from '../../utils/format';
import { costPrecisionAtom } from '../../state/displaySettings';
import Field from '../common/Field';
import useMediaQuery from '../common/useMediaQuery';
import Equation from '../common/Equation';
import HelpLink from '../common/HelpLink';
import NumberInput from '../common/NumberInput';
import LoadProfileField from './LoadProfileField';
import KindBadge from '../common/KindBadge';
import { POOL_ICON } from '../../state/breakdown/kindIdentity';
import './PoolPanel.css';

const machineTypes = config.nodeConfig.MachineTypes.map(({ value }) => ({
  value,
  label: value,
}));
const scalingModes = [
  { value: 'fixed', label: 'Fixed Size' },
  { value: 'autoscaling', label: 'Autoscaling' },
] as const;
const { AutoScalerMin, AutoScalerMax, AdditionalNodeVolume } =
  config.nodeConfig;

interface Props {
  id: string;
  title: string;
  pool: PoolCosts;
  updateMachine: (machine: MachineSetup) => void;
  onClone: () => void;
  // Only additional pools can be removed or change machine type.
  onRemove?: () => void;
  // Off while the pool is the only one: its cost is the section's subtotal.
  showCost?: boolean;
  // The pool's colour in the cost flow and Cluster Total.
  color: string;
}

export default function PoolPanel({
  id,
  title,
  pool,
  updateMachine,
  onClone,
  onRemove,
  showCost = true,
  color,
}: Props) {
  // Collapsing only tidies the page, so it stays local and is not shared.
  const [open, setOpen] = useState(true);
  const [toast, setToast] = useState<string | null>(null);
  const { machine, scenarios } = pool;
  const phone = useMediaQuery('(max-width: 600px)');
  const MachineType = phone ? Select : SegmentedChoice;
  const isBase = !onRemove;
  const hours = useAtomValue(timeConsumptionState);
  const conversionRate = useAtomValue(applyConversionRateState);
  const precision = useAtomValue(costPrecisionAtom);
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

  const header = poolHeaderView(pool, scenario, precision);
  const canScale = Boolean(header.range);
  const equation = poolEquation(
    pool,
    hours,
    scenario,
    conversionRate,
    precision,
  );
  const flow = poolCostFlow(pool, hours, scenario, conversionRate, precision);

  const contentId = `${id}-content`;
  const copy = async () => {
    setToast(
      (await copyText(poolParameterText(title, machine)))
        ? 'Parameters copied'
        : 'Copy the parameters from Provision This Cluster',
    );
  };

  return (
    <section
      id={id}
      className={`pool${open ? '' : ' pool--collapsed'}`}
      aria-labelledby={`${id}-title`}
    >
      <div className="pool-header">
        <PoolToggle
          title={title}
          open={open}
          controls={contentId}
          setOpen={setOpen}
        />
        <KindBadge icon={POOL_ICON} color={color} />
        <div className="pool-header-text">
          <Title id={`${id}-title`} level="H4" size="H6">
            {title}
          </Title>
          {/* Machine types are VM families, not categories to tell apart at a
              glance, so the type leads the summary as plain text instead of a
              tag. Fiori keeps colour for status. */}
          <span className="pool-header-summary">
            {header.machineType} · {header.summary}
          </span>
        </div>
        {/* The answer to how the price is reached sits right after it, the
            same icon as the summary's total. A lone base pool shows no price
            here (the summary has it) but keeps its formula. */}
        <div className="pool-header-cost">
          {showCost && (
            <span className="pool-header-amounts">
              {formatCurrency(
                scenarios[scenario].compute * conversionRate,
                precision,
              )}
              {/* A second line only when it adds a range; a fixed pool's CU
                  would repeat the price. */}
              {canScale && (
                <span className="pool-header-range">
                  {`${scenario === 'estimated' ? '' : `${SCENARIO_NAMES[scenario]} · `}up to ${formatCurrency(scenarios.max.compute * conversionRate, precision)}`}
                </span>
              )}
            </span>
          )}
          <HowCalculated label={`How ${title} Is Priced`} wide={Boolean(flow)}>
            <PoolEquation id={id} title={title} view={equation} flow={flow} />
          </HowCalculated>
        </div>
        {/* Fiori puts an item's secondary actions in an overflow menu, the
            destructive one last. The base pool cannot be deleted. */}
        <div className="pool-header-menu">
          <Menu
            label={`${title} Actions`}
            icon="overflow"
            iconOnly
            manual
            items={[
              { label: 'Clone Pool', icon: 'duplicate', onSelect: onClone },
              { label: 'Copy Parameters', icon: 'copy', onSelect: copy },
              ...(onRemove
                ? [
                    {
                      label: 'Delete Pool',
                      icon: 'delete',
                      onSelect: onRemove,
                      separatorBefore: true,
                    },
                  ]
                : []),
            ]}
          />
        </div>
      </div>
      {/* Hidden rather than unmounted, so fields keep their local state. */}
      <div id={contentId} className="pool-content kpc-stack" hidden={!open}>
        <div className="pool-fields">
          {/* The base pool's type is fixed; its header summary names it. */}
          {!isBase && (
            <Field label="Machine Type" wide className="pool-field-type">
              <MachineType
                id={`${id}-machine-type`}
                className="pool-machine-type"
                accessibleName={`${title} Machine Type`}
                options={machineTypes}
                value={machine.machineType.value}
                onChange={(next) =>
                  updateMachine(withMachineType(machine, next))
                }
              />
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
            <SegmentedChoice
              id={`${id}-scaling-mode`}
              className="pool-scaling-mode"
              accessibleName={`${title} Scaling Mode`}
              options={scalingModes}
              value={scalingMode}
              onChange={setScalingMode}
            />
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
      </div>
      <Toast message={toast} onClose={() => setToast(null)} />
    </section>
  );
}

interface ToggleProps {
  title: string;
  open: boolean;
  controls: string;
  setOpen: (open: boolean) => void;
}

// The expand button of a Fiori panel, before the title. Agents open and close
// the pool through the same disclosure primitive as How This Pool Is Priced.
function PoolToggle({ title, open, controls, setOpen }: ToggleProps) {
  const handle = usePrimitive(disclosure, {
    open,
    onOpenChange(next, details) {
      if (typeof next !== 'boolean') return details.cancel();
      setOpen(next);
    },
  });
  const button = (
    <UI5Button
      className="pool-toggle"
      design="Transparent"
      icon={open ? 'slim-arrow-down' : 'slim-arrow-right'}
      accessibleName={title}
      tooltip={open ? 'Collapse' : 'Expand'}
      accessibilityAttributes={{
        expanded: open,
        controls: controls as Lowercase<string>,
      }}
      onClick={() => handle.api.setOpen(!open, sourceOf())}
    />
  );
  return usePart(
    handle,
    'root',
    {},
    { 'aria-label': title, render: button },
    'div',
  );
}

// The pool's charges drawn like the summary's cost flow, once there is more
// than one to compare; a single band would only repeat the equation.
function poolCostFlow(
  pool: PoolCosts,
  hours: number,
  scenario: CostScenario,
  conversionRate: number,
  precision: CostFlowInput['precision'],
): CostFlowInput | undefined {
  const groups = poolCostLineGroups(pool, hours, scenario);
  const lines = groups.flatMap((group) => group.lines);
  if (lines.length < 2) return undefined;
  const cu = lines.reduce((sum, line) => sum + line.cu, 0);
  return {
    groups,
    totalCosts: { CU: cu, CC: cu * conversionRate },
    conversionRate,
    precision,
  };
}

// The same answer as the summary's: a lead, the equation, then the diagrams:
// the pool's cost flow and its range between its minimum and maximum.
function PoolEquation({
  id,
  title,
  view,
  flow,
}: {
  id: string;
  title: string;
  view: ReturnType<typeof poolEquation>;
  flow?: CostFlowInput;
}) {
  const { resources, compute, disk, range } = view;
  return (
    <>
      <p className="summary-calc-lead">Each node provides {resources}.</p>
      <Equation terms={compute} label="Compute" />
      {disk && (
        <section aria-labelledby={`${id}-disk-title`}>
          <Title id={`${id}-disk-title`} level="H3" size="H6">
            Extra Disk
          </Title>
          <Equation terms={disk} label="Extra disk" />
        </section>
      )}
      {flow && (
        <section aria-labelledby={`${id}-flow-title`}>
          <Title id={`${id}-flow-title`} level="H3" size="H6">
            Cost Flow
          </Title>
          <CostSankey detail="full" dense input={flow} />
        </section>
      )}
      {range && (
        <CostRangeBlock
          id={`${id}-range`}
          title="With Autoscaling"
          aside={
            <span className="cost-range-load">
              Estimated load: {range.loadLabel}
            </span>
          }
          track={range}
          figures={range.options.map((option) => ({
            ...option,
            id: `${id}-range-${option.key}`,
          }))}
          selected={range.scenario}
          legend={`${title} scenario`}
          ariaLabel={`${title} cost range with autoscaling`}
          readOnly
        />
      )}
    </>
  );
}
