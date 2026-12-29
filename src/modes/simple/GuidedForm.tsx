import { CSSProperties, useLayoutEffect, useRef, useState } from 'react';
import { useAtomValue, useSetAtom } from 'jotai';
import { Input } from '@ui5/webcomponents-react/Input';
import Button from '../../ui/actions/Button';
import Select from '../../ui/fields/Select';
import Field from '../../components/common/Field';
import GuidedChoice from './GuidedChoice';
import Disclosure from '../../components/common/Disclosure';
import SizingPriority from './SizingPriority';
import {
  MessageStrip,
  Table,
  TableCell,
  TableHeaderCell,
  TableHeaderRow,
  TableRow,
  Text,
} from '@ui5/webcomponents-react';
import { Card } from '@ui5/webcomponents-react/Card';
import { CardHeader } from '@ui5/webcomponents-react/CardHeader';
import { ANCHORS } from '../../components/anchors';
import config from '../../config.json';
import LoadWeek from '../../components/common/LoadWeek';
import HelpLink from '../../components/common/HelpLink';
import NumberInput from '../../components/common/NumberInput';
import useMediaQuery from '../../components/common/useMediaQuery';
import { redisTierOptionsAtom } from '../../state/additionalConfig/redisTiers';
import { timeConsumptionState } from '../../state/additionalConfig/timeConsumptionState';
import { hoursAtMax, LOAD_PROFILES } from '../../state/nodes/loadProfiles';
import { formatNumber, plural } from '../../utils/format';
import { appColor } from '../../components/Cluster/ClusterPicture';
import { clusterReservedGib } from '../../calculatorFunctions/sizing/planCluster';
import {
  applicationDemand,
  CPU_OPTIONS,
  DEFAULT_APP_CPU,
  workloadDemand,
  withPriority,
  GUIDED_LIMITS,
  type GuidedAnswers,
  guidedAnswersAtom,
  GuidedApp,
  guidedPlanAtom,
  guidedPeakNodes,
  guidedVolumes,
  MEMORY_OPTIONS_MB,
  PEAK_OPTIONS,
} from './guidedState';
import {
  loadChange,
  memoryLabel,
  MODULE_CHOICES,
  modulesChange,
} from './guidedChoices';
import ImportDialog from './ImportDialog';

const LOAD_OPTIONS = LOAD_PROFILES.map((profile) => ({
  label: profile.label,
  value: profile.percent ? String(profile.percent) : 'steady',
  description: profile.description,
  preview: <LoadWeek profile={profile} showDays />,
}));
const TOTAL_MEMORY_LABEL = 'Memory of All Running Instances Together';
const MEMORY_OPTIONS = MEMORY_OPTIONS_MB.map((mb) => ({
  value: String(mb),
  label: memoryLabel(mb),
}));
const CPU_CHOICES = CPU_OPTIONS.map((cpu) => ({
  value: String(cpu),
  label: `${formatNumber(cpu, 3)} vCPU`,
}));
const PEAK_LABEL = 'Peak Demand';
const MODULE_LABEL = 'Kyma Modules';
const REDIS_LABEL = 'Redis Cache Provisioned by Kyma (Legacy)';

interface SectionProps {
  answers: GuidedAnswers;
  answer: (changes: Partial<GuidedAnswers>) => void;
}

function Applications({ answers, answer }: SectionProps) {
  const { apps } = answers;
  const demand = workloadDemand(answers);
  const knownCpu = apps.every((app) => app.vcpus !== undefined);
  const imported = apps.some((app) => app.instances > 1);
  const phone = useMediaQuery('(max-width: 600px)');
  const [importing, setImporting] = useState(false);
  // Keys stay out of public answers. Recycle a removed key only after
  // the retained rows so their focused inputs keep their identity.
  const [rowKeys, setRowKeys] = useState(() =>
    Array.from({ length: GUIDED_LIMITS.apps }, (_, i) => `application-${i}`),
  );
  const focusRow = useRef<number | null>(null);
  useLayoutEffect(() => {
    if (focusRow.current === null || !apps[focusRow.current]) return;
    document.getElementById(`guided-app-${focusRow.current}-name`)?.focus();
    focusRow.current = null;
  }, [apps]);

  const remove = (index: number) => {
    const keys = [...rowKeys];
    keys.push(...keys.splice(index, 1));
    setRowKeys(keys);
    focusRow.current = Math.min(index, apps.length - 2);
    answer({ apps: apps.filter((_, i) => i !== index) });
  };
  const setApp = (index: number, changes: Partial<GuidedApp>) =>
    answer({
      apps: apps.map((app, i) => (i === index ? { ...app, ...changes } : app)),
    });
  const volumes = guidedVolumes(answers);
  const volumesFull = volumes.length >= GUIDED_LIMITS.volumes;
  const storage = volumes.reduce((sum, gib) => sum + gib, 0);

  return (
    <>
      {answers.sizing === 'total' ? (
        <>
          <Text className="guided-help">
            This shared estimate uses one memory figure for all applications.
            Kyma sizing assumes it can be split evenly across the nodes.
          </Text>
          <Field
            className="guided-field"
            label={TOTAL_MEMORY_LABEL}
            htmlFor="guided-memory"
          >
            <NumberInput
              id="guided-memory"
              accessibleName={TOTAL_MEMORY_LABEL}
              value={answers.memoryGib}
              setValue={(memoryGib) => answer({ memoryGib })}
              min={GUIDED_LIMITS.memoryGib.min}
              max={GUIDED_LIMITS.memoryGib.max}
              step={8}
              snapStep={GUIDED_LIMITS.memoryGib.step}
              unit="GiB"
            />
          </Field>
          <Button
            design="Transparent"
            data-agent-hidden
            onClick={() => answer({ sizing: 'apps' })}
          >
            List Applications
          </Button>
        </>
      ) : (
        <>
          <div className="guided-table">
            <div className="guided-table-toolbar kpc-inline">
              <span className="guided-table-summary">
                {plural(apps.length, 'application')}
                {knownCpu && ` · ${formatNumber(demand.vcpus, 3)} vCPU`} ·{' '}
                {formatNumber(demand.memoryGib, 3)} GiB memory
                {storage > 0 && ` · ${formatNumber(storage)} GiB storage`}
              </span>
              <Button
                icon="ai"
                design="Transparent"
                accessibleName="Import Applications with AI"
                accessibilityAttributes={{ hasPopup: 'dialog' }}
                title="Import Applications with AI"
                onClick={() => setImporting(true)}
                data-agent-hidden
              >
                Import
              </Button>
              <Button
                accessibleName="Add Application"
                disabled={apps.length >= GUIDED_LIMITS.apps}
                onClick={() => {
                  focusRow.current = apps.length;
                  answer({
                    apps: [
                      ...apps,
                      {
                        name: '',
                        instances: 1,
                        vcpus: DEFAULT_APP_CPU,
                        memoryMb: 1024,
                      },
                    ],
                  });
                }}
              >
                {phone ? 'Add' : 'Add Application'}
              </Button>
            </div>
            <Table
              accessibleName="Applications"
              overflowMode="Popin"
              headerRow={
                <TableHeaderRow sticky>
                  <TableHeaderCell minWidth="9rem" importance={4}>
                    Application
                  </TableHeaderCell>
                  <TableHeaderCell width="9rem" importance={3}>
                    CPU
                  </TableHeaderCell>
                  <TableHeaderCell width="9rem" importance={2}>
                    Memory
                  </TableHeaderCell>
                  <TableHeaderCell width="9rem" importance={1}>
                    Storage (GiB)
                  </TableHeaderCell>
                  <TableHeaderCell width="3rem" importance={4}>
                    <span className="visually-hidden">Remove</span>
                  </TableHeaderCell>
                </TableHeaderRow>
              }
            >
              {apps.map((app, index) => {
                const { normal, peak } = applicationDemand(app, answers);
                return (
                  <TableRow key={rowKeys[index]} rowKey={rowKeys[index]}>
                    <TableCell>
                      <div className="guided-app-identity">
                        <div className="guided-app-name-cell">
                          <span
                            className="guided-dot"
                            style={
                              {
                                '--dot-color': appColor(index).fill,
                              } as CSSProperties
                            }
                          />
                          <Input
                            id={`guided-app-${index}-name`}
                            value={app.name}
                            placeholder={`App ${index + 1}`}
                            data-agent-hidden
                            maxlength={GUIDED_LIMITS.nameLength}
                            accessibleName={`Name of application ${index + 1}`}
                            onInput={(event) =>
                              setApp(index, { name: event.target.value })
                            }
                          />
                        </div>
                        {(imported || normal > 1 || peak > normal) && (
                          <span className="guided-planned">
                            {formatNumber(normal)} running
                            {peak > normal &&
                              ` · ${formatNumber(peak)} at peak`}
                          </span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Select
                        id={`guided-app-${index}-cpu`}
                        className="guided-app-size"
                        accessibleName={`CPU for application ${index + 1}`}
                        value={String(app.vcpus ?? 'unknown')}
                        options={
                          app.vcpus === undefined
                            ? [
                                { value: 'unknown', label: 'Not set' },
                                ...CPU_CHOICES,
                              ]
                            : CPU_CHOICES
                        }
                        onChange={(value) =>
                          setApp(index, { vcpus: Number(value) })
                        }
                      />
                    </TableCell>
                    <TableCell>
                      <Select
                        id={`guided-app-${index}-memory`}
                        className="guided-app-size"
                        accessibleName={`Memory for application ${index + 1}`}
                        value={String(app.memoryMb)}
                        options={MEMORY_OPTIONS}
                        onChange={(value) =>
                          setApp(index, { memoryMb: Number(value) })
                        }
                      />
                    </TableCell>
                    <TableCell>
                      <NumberInput
                        id={`guided-app-${index}-volume`}
                        accessibleName={`Storage for application ${index + 1} in GiB`}
                        value={app.volumeGib ?? 0}
                        setValue={(volumeGib) =>
                          setApp(index, { volumeGib: volumeGib || undefined })
                        }
                        min={GUIDED_LIMITS.volumeGib.min}
                        max={GUIDED_LIMITS.volumeGib.max}
                        step={config.Storage.Step}
                        snapStep={GUIDED_LIMITS.volumeGib.step}
                        disabled={volumesFull && !app.volumeGib}
                        centered
                      />
                    </TableCell>
                    <TableCell>
                      <Button
                        icon="delete"
                        design="Transparent"
                        title="Remove application"
                        data-agent-hidden
                        accessibleName={`Remove application ${index + 1}`}
                        disabled={apps.length === 1}
                        onClick={() => remove(index)}
                      />
                    </TableCell>
                  </TableRow>
                );
              })}
            </Table>
          </div>
          <p className="guided-help">
            CPU and memory are per instance. We estimate how many to run from
            your priority and busy times.
            {imported &&
              ' Imported instance counts set the minimum for each app.'}
            {!knownCpu &&
              ' This link has missing CPU requests. Only memory is checked for those apps.'}{' '}
            Storage keeps files between restarts. Leave it at 0 if your data
            lives elsewhere.
            {storage > 0 &&
              ` Each app’s storage is billed separately in ${formatNumber(config.Storage.Step)} GiB blocks.`}
          </p>
          {volumesFull && (
            <MessageStrip design="Information" hideCloseButton>
              You can include up to {formatNumber(GUIDED_LIMITS.volumes)}{' '}
              storage volumes. Set storage to 0 for one app to add it elsewhere.
            </MessageStrip>
          )}
          {apps.length >= GUIDED_LIMITS.apps && (
            <Text className="guided-help">
              This estimate has reached the limit of{' '}
              {formatNumber(GUIDED_LIMITS.apps)} applications.
            </Text>
          )}
          <ImportDialog open={importing} onClose={() => setImporting(false)} />
        </>
      )}
      {(answers.dataGib > 0 || answers.sizing === 'total') && (
        <Field
          className="guided-field"
          label="Unassigned Storage"
          htmlFor="guided-data"
          note="This volume came from the shared estimate. Set it to 0 to remove it."
        >
          <NumberInput
            id="guided-data"
            value={answers.dataGib}
            setValue={(dataGib) => answer({ dataGib })}
            min={GUIDED_LIMITS.dataGib.min}
            max={GUIDED_LIMITS.dataGib.max}
            step={config.Storage.Step}
            snapStep={GUIDED_LIMITS.dataGib.step}
            unit="GiB"
          />
        </Field>
      )}
    </>
  );
}

function BusyTimes({ answers, answer }: SectionProps) {
  const plan = useAtomValue(guidedPlanAtom);
  const steady = answers.peakFactor === 1;
  const hours = useAtomValue(timeConsumptionState);
  const busyHours = hoursAtMax(hours, answers.loadPercent);

  const demand = workloadDemand(answers);
  const peakLabel = PEAK_OPTIONS.find(
    ({ factor }) => factor === answers.peakFactor,
  )?.summary;
  const peak = plan ? guidedPeakNodes(answers, plan) : 0;

  return (
    <>
      <Text className="guided-help">
        When do your applications need more capacity in a typical week?
      </Text>
      <GuidedChoice
        label="Load"
        variant="list"
        options={LOAD_OPTIONS}
        value={steady ? 'steady' : String(answers.loadPercent)}
        onChange={(value) => {
          const changes = loadChange(answers, value);
          if (changes) answer(changes);
        }}
      />
      {!steady && (
        <div id="guided-peak" className="guided-field">
          {plan?.fits && (
            <p className="guided-help" aria-live="polite">
              {answers.sizing === 'apps' &&
                `We assume ${peakLabel}, going from ${formatNumber(demand.normal)} to ${plural(demand.peak, 'running instance')}. `}
              {!plan.peak.fits
                ? `Demand exceeds the limit of ${plural(peak, 'node')} for this pool. The price covers only the available capacity.`
                : peak === plan.nodes
                  ? `Your ${plural(plan.nodes, 'node')} have enough room, so the price stays the same.`
                  : `${answers.priority === 'resilience' ? 'The application pool' : 'The cluster'} scales from ${formatNumber(plan.nodes)} to ${plural(peak, 'node')} for about ${formatNumber(busyHours, 1)} of your ${plural(hours, 'hour')}. You pay for the extra nodes only while they run.`}
            </p>
          )}
        </div>
      )}
    </>
  );
}

function Modules({ answers, answer }: SectionProps) {
  const tiers = useAtomValue(redisTierOptionsAtom);
  const phone = useMediaQuery('(max-width: 600px)');
  const plan = useAtomValue(guidedPlanAtom);
  const nodes =
    (plan?.nodes ?? config.nodeConfig.AutoScalerMin.Min) +
    (answers.priority === 'resilience'
      ? config.nodeConfig.AutoScalerMin.Min
      : 0);
  const saved =
    clusterReservedGib(nodes, 'default') - clusterReservedGib(nodes, 'minimal');

  const selectModules = (value: string) => {
    const changes = modulesChange(value);
    if (changes) answer(changes);
  };

  return (
    <>
      {answers.peakFactor > 1 && (
        <Field label={PEAK_LABEL}>
          <GuidedChoice
            label={PEAK_LABEL}
            options={PEAK_OPTIONS.map(({ factor, label }) => ({
              value: String(factor),
              label,
            }))}
            value={String(answers.peakFactor)}
            onChange={(value) => answer({ peakFactor: Number(value) })}
          />
        </Field>
      )}
      <Field label={MODULE_LABEL} className="guided-field">
        <GuidedChoice
          label={MODULE_LABEL}
          variant={phone ? 'radios' : 'segments'}
          options={MODULE_CHOICES}
          value={answers.modules}
          onChange={selectModules}
        />
        <Text className="guided-help">
          {answers.modules === 'default'
            ? 'Istio, API Gateway and SAP BTP Operator. Istio also runs on every machine.'
            : `Without Istio and API Gateway the cluster keeps about ${formatNumber(saved, 2)} GiB more for your applications, but they cannot be exposed with API Rules.`}{' '}
          Changing your priority restores its module settings.{' '}
          <HelpLink docKey="module-sizing">Module Sizing</HelpLink>
        </Text>
      </Field>
      <Field
        className="guided-field guided-legacy"
        label={REDIS_LABEL}
        htmlFor="guided-redis"
      >
        <Text className="guided-help">
          Kyma&apos;s own Redis cache was a temporary offering and is kept for
          clusters that already use it. For anything new, use the Redis service
          on SAP BTP instead. If you have one today, add it here so the estimate
          matches your bill. <HelpLink docKey="redis">Redis tiers</HelpLink>
        </Text>
        <Select
          id="guided-redis"
          className="guided-select"
          accessibleName={REDIS_LABEL}
          value={answers.redisTier}
          onChange={(redisTier) => answer({ redisTier })}
          options={tiers.map(({ key, additionalText }) => ({
            value: key,
            label: additionalText ? key : 'Not using it',
            additionalText,
          }))}
        />
      </Field>
    </>
  );
}

export default function GuidedForm({ answers }: { answers: GuidedAnswers }) {
  const setAnswers = useSetAtom(guidedAnswersAtom);
  const answer = (changes: Partial<GuidedAnswers>) =>
    setAnswers({ ...answers, ...changes });

  return (
    <>
      <Card
        id={ANCHORS.guidedApps}
        tabIndex={-1}
        header={<CardHeader titleText="Applications" />}
      >
        <div className="guided-fields">
          <Applications answers={answers} answer={answer} />
        </div>
      </Card>
      {answers.sizing === 'apps' && (
        <Card
          id={ANCHORS.guidedPriority}
          tabIndex={-1}
          header={<CardHeader titleText="What Matters Most?" />}
        >
          <div className="guided-fields">
            <SizingPriority
              onChange={(priority) =>
                setAnswers(withPriority(answers, priority))
              }
            />
          </div>
        </Card>
      )}
      <Card
        id={ANCHORS.guidedBusy}
        tabIndex={-1}
        header={<CardHeader titleText="Busy Times" />}
      >
        <div className="guided-fields">
          <BusyTimes answers={answers} answer={answer} />
        </div>
      </Card>
      <Disclosure title="Optional Settings" className="guided-options">
        <div className="kpc-stack">
          <Modules answers={answers} answer={answer} />
        </div>
      </Disclosure>
    </>
  );
}
