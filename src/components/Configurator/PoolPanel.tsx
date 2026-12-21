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
import {
  baseParameters,
  workerParameters,
} from '../../state/nodes/poolParameters';
import { provisioningTargetAtom } from '../../state/nodes/provisioningState';
import { supportsExtraDisk } from '../../state/nodes/provisioningPlans';
import Select from '../../ui/fields/Select';
import HowCalculated from '../common/HowCalculated';
import { CostRangeBlock } from '../Summary/CostRange';
import CostSankey from '../Summary/CostSankey';
import { poolCostLineGroups, poolName } from '../../state/breakdown/costLines';
import { CostFlowInput } from '../../state/breakdown/costFlow';
import config from '../../config.json';
import {
  canScaleOut,
  type MachineSetup,
} from '../../state/nodes/machineSetupState';
import { CostScenario, PoolCosts } from '../../state/costState';
import { effectiveScenarioAtom } from '../../state/scenarioState';
import { timeConsumptionState } from '../../state/additionalConfig/timeConsumptionState';
import { applyConversionRateState } from '../../state/additionalConfig/applyConversionRateState';
import { STORAGE_BLOCK_SIZE_GIB } from '../../calculatorFunctions/storageCosts/storageBlocks';
import { poolEquation } from '../../state/nodes/poolEquation';
import { poolHeaderView } from '../../state/nodes/poolHeaderView';
import { SCENARIO_NAMES } from '../../state/nodes/scenarioNames';
import { nodeDiskText } from '../../state/nodes/poolResourceText';
import {
  withMachineType,
  withMaxNodes,
  withMinNodes,
  withVMSize,
} from '../../state/nodes/poolTransitions';
import { vmSizeOptions } from '../../state/nodes/vmSizeOptions';
import { formatCurrency, formatNumber } from '../../utils/format';
import { costPrecisionAtom } from '../../state/displaySettings';
import Field from '../common/Field';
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
const { AutoScalerMin, AutoScalerMax, AdditionalNodeVolume } =
  config.nodeConfig;
// At the provisioning limit, one decrement returns to the last full block.
const lastDiskStep =
  AdditionalNodeVolume.Max % STORAGE_BLOCK_SIZE_GIB || STORAGE_BLOCK_SIZE_GIB;

interface Props {
  id: string;
  index: number;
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
  index,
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
  const isBase = index === 0;
  const title = poolName(index);
  const target = useAtomValue(provisioningTargetAtom);
  const hours = useAtomValue(timeConsumptionState);
  const conversionRate = useAtomValue(applyConversionRateState);
  const precision = useAtomValue(costPrecisionAtom);
  const scenario = useAtomValue(effectiveScenarioAtom);
  const update = (changes: Partial<MachineSetup>) =>
    updateMachine({ ...machine, ...changes });
  const canScale = canScaleOut(machine);
  const header = poolHeaderView(pool, scenario, precision);
  const disk = nodeDiskText(machine);
  const extraDisk = machine.additionalVolumeGib;
  const diskAvailable = supportsExtraDisk(target);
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
    const result = isBase
      ? baseParameters(machine, target)
      : workerParameters(machine, index, target);
    if (!result.ok) {
      setToast(result.error);
      return;
    }
    setToast(
      (await copyText(JSON.stringify(result.parameters, null, 2)))
        ? `${title} JSON copied for ${target.plan} in ${target.region}`
        : 'Select the pool parameters in Provision This Cluster and copy them manually',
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
          <span className="pool-header-summary">
            {!open && `${header.machineType} · `}
            {header.summary}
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
              { label: 'Copy Pool JSON', icon: 'copy', onSelect: copy },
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
      <div id={contentId} className="pool-fields" hidden={!open}>
        <Field
          label="Machine"
          htmlFor={isBase ? `${id}-vm-size` : `${id}-machine-type`}
        >
          {isBase ? (
            <span className="pool-machine-type">{header.machineType}</span>
          ) : (
            <Select
              id={`${id}-machine-type`}
              accessibleName={`${title} Machine Type`}
              options={machineTypes}
              value={machine.machineType.value}
              onChange={(next) => updateMachine(withMachineType(machine, next))}
            />
          )}
          <Select
            id={`${id}-vm-size`}
            className="vm-size-select"
            accessibleName={`${title} VM Size`}
            options={vmSizeOptions(machine.machineType)}
            value={machine.VMSize.value}
            onChange={(value) => updateMachine(withVMSize(machine, value))}
          />
        </Field>

        <Field
          label="Nodes"
          htmlFor={`${id}-nodes`}
          className="pool-node-range"
          note={canScale ? 'Autoscaling' : 'Fixed size'}
        >
          <div className="pool-node-counts">
            <span className="pool-range-start">From</span>
            <NumberInput
              id={`${id}-nodes`}
              centered
              accessibleName={`${title} Minimum Nodes`}
              value={machine.minAutoscaler}
              setValue={(min) => updateMachine(withMinNodes(machine, min))}
              min={isBase ? AutoScalerMin.Min : AutoScalerMin.MinWorkerNodes}
              max={AutoScalerMin.Max}
              step={AutoScalerMin.Step}
            />
            <span>to</span>
            <NumberInput
              id={`${id}-max-nodes`}
              centered
              accessibleName={`${title} Maximum Nodes`}
              value={machine.maxAutoscaler}
              setValue={(max) => updateMachine(withMaxNodes(machine, max))}
              min={machine.minAutoscaler}
              max={AutoScalerMax.Max}
              step={AutoScalerMax.Step}
            />
          </div>
        </Field>

        <Field
          label="Extra Disk"
          hintSubject={`${title} Extra Disk per Node`}
          htmlFor={`${id}-volume`}
          hint={
            <>
              Each node includes {disk.included} for container images and logs.
              {diskAvailable ? (
                <>
                  {' '}
                  Enter {formatNumber(AdditionalNodeVolume.Min)}–
                  {formatNumber(AdditionalNodeVolume.Max)} GiB extra per node in
                  whole GiB. The JSON uses this amount. The cost estimate rounds
                  it up to {formatNumber(STORAGE_BLOCK_SIZE_GIB)} GiB blocks per
                  node.
                </>
              ) : (
                <> Choose a different plan or region to add extra disk.</>
              )}{' '}
              Use Storage for application data.{' '}
              <HelpLink docKey="additional-volume">
                About additional node disk
              </HelpLink>
            </>
          }
          note={
            <>
              <span>
                {diskAvailable
                  ? disk.note
                  : extraDisk
                    ? `Set to 0 GiB for ${target.region}`
                    : `Unavailable in ${target.region}`}
              </span>
              <span>{disk.total}</span>
            </>
          }
        >
          <NumberInput
            id={`${id}-volume`}
            centered
            accessibleName={`${title} Extra Disk per Node`}
            value={extraDisk}
            setValue={(additionalVolumeGib) => update({ additionalVolumeGib })}
            min={AdditionalNodeVolume.Min}
            max={diskAvailable ? AdditionalNodeVolume.Max : 0}
            disabled={!diskAvailable && extraDisk === 0}
            step={
              extraDisk === AdditionalNodeVolume.Max
                ? lastDiskStep
                : STORAGE_BLOCK_SIZE_GIB
            }
            snapStep={AdditionalNodeVolume.Step}
            unit="GiB"
          />
        </Field>

        <LoadProfileField
          id={id}
          poolTitle={title}
          machine={machine}
          hours={hours}
          setPercent={(loadPercent) => update({ loadPercent })}
        />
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
