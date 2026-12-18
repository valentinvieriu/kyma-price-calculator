import { CSSProperties, ReactNode, useEffect, useRef, useState } from 'react';
import { useAtomValue } from 'jotai';
import { Input } from '@ui5/webcomponents-react/Input';
import Button from '../../ui/actions/Button';
import Select from '../../ui/fields/Select';
import Field from '../../components/common/Field';
import GuidedChoice from './GuidedChoice';
import scrollToElement from '../../utils/scrollTo';
import {
  MessageStrip,
  Table,
  TableCell,
  TableHeaderCell,
  TableHeaderRow,
  TableRow,
  Text,
  Title,
} from '@ui5/webcomponents-react';
import config from '../../config.json';
import HelpLink from '../../components/common/HelpLink';
import NumberInput from '../../components/common/NumberInput';
import useMediaQuery from '../../components/common/useMediaQuery';
import calculateAdditionalCosts from '../../calculatorFunctions/additionalConfig/calculateAdditionalCosts';
import { timeConsumptionState } from '../../state/additionalConfig/timeConsumptionState';
import { LOAD_PROFILES } from '../../state/nodes/loadProfiles';
import { formatCU, formatNumber } from '../../utils/format';
import { appColor } from '../../components/Cluster/ClusterPicture';
import { clusterReservedGib } from '../../calculatorFunctions/sizing/planCluster';
import {
  appMemoryGib,
  BACKING_SERVICES,
  CLUSTER_DATA_GIB,
  fitsWithoutScaling,
  GUIDED_LIMITS,
  GuidedAnswers,
  GuidedApp,
  guidedPlanAtom,
  guidedPeakNodes,
  isExample,
  MEMORY_OPTIONS_MB,
  PEAK_FACTORS,
} from './guidedState';
import {
  dataChange,
  loadChange,
  memoryLabel,
  MODULE_CHOICES,
  modulesChange,
  sizingChange,
} from './guidedRecap';
import ImportDialog from './ImportDialog';

const tiers = config.RedisCosts.Tiers;
const DATA_CHOICES_GIB = [0, 50, 100, 250, 500];
const DATA_OPTIONS = [
  ...DATA_CHOICES_GIB.map((gib) => ({
    value: String(gib),
    label: gib === 0 ? 'None' : `${gib} GiB`,
  })),
  { value: 'other', label: 'Other' },
];
const LOAD_OPTIONS = LOAD_PROFILES.map(({ label, percent, description }) => ({
  label,
  value: percent ? String(percent) : 'steady',
  description: percent
    ? description
    : 'About the same load around the clock. The cluster keeps one size.',
}));
const TOTAL_MEMORY_LABEL = 'Memory of All Running Instances Together';
const MEMORY_OPTIONS = MEMORY_OPTIONS_MB.map((mb) => ({
  value: String(mb),
  label: memoryLabel(mb),
}));
const PEAK_LABEL = 'How Much Capacity Does a Peak Need, Compared with Normal?';
const DATA_LABEL = 'Data Your Applications Keep on Disk';
const MODULE_LABEL = 'Kyma Modules';
const REDIS_LABEL = 'Redis Cache Provisioned by Kyma (Legacy)';

interface StepProps {
  answers: GuidedAnswers;
  answer: (changes: Partial<GuidedAnswers>) => void;
}

// Step 2: what runs. A list like the one Cloud Foundry shows, or just the
// total for those who only know that.
export function AppsStep({ answers, answer }: StepProps) {
  const { apps } = answers;
  const [importing, setImporting] = useState(false);
  // Keys stay out of public answers. Recycle a removed key only after
  // the retained rows so their focused inputs keep their identity.
  const [rowKeys, setRowKeys] = useState(() =>
    Array.from({ length: GUIDED_LIMITS.apps }, (_, i) => `application-${i}`),
  );
  const remove = (index: number) => {
    const keys = [...rowKeys];
    keys.push(...keys.splice(index, 1));
    setRowKeys(keys);
    answer({ apps: apps.filter((_, i) => i !== index) });
  };
  // On a phone the toolbar keeps the import's text and Add shrinks to its icon.
  const narrow = useMediaQuery('(max-width: 600px)');
  const fromCloudFoundry = answers.origin === 'cloud-foundry';
  const setApp = (index: number, changes: Partial<GuidedApp>) =>
    answer({
      apps: apps.map((app, i) => (i === index ? { ...app, ...changes } : app)),
    });

  return (
    <div className="guided-step">
      <Title level="H2" size="H4">
        2. Applications
      </Title>
      <Text className="guided-help">
        {fromCloudFoundry
          ? 'One line per application, as Cloud Foundry runs it today: cf app <name> shows its instances and memory.'
          : 'One line per application or service you plan to run. Rough numbers are fine.'}
      </Text>
      <GuidedChoice
        label="How to size the applications"
        options={[
          { value: 'apps', label: 'List Applications' },
          { value: 'total', label: 'Total Memory' },
        ]}
        value={answers.sizing}
        onChange={(value) => {
          const changes = sizingChange(answers, value);
          if (changes) answer(changes);
        }}
      />

      {answers.sizing === 'total' ? (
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
            unit="GiB in total"
          />
        </Field>
      ) : (
        <>
          {isExample(answers) && (
            <MessageStrip design="Information" hideCloseButton>
              {fromCloudFoundry
                ? 'These are example applications. Paste your own from Cloud Foundry, or edit the rows.'
                : 'These are example applications. Replace them with yours.'}
            </MessageStrip>
          )}
          <div className="guided-table">
            <div className="guided-table-toolbar kpc-inline">
              <Title level="H3" size="H6" className="guided-table-title">
                {`Applications (${apps.length})`}
              </Title>
              {fromCloudFoundry && (
                <Button
                  icon="upload"
                  title="Paste from Cloud Foundry"
                  accessibleName="Paste from Cloud Foundry"
                  onClick={() => setImporting(true)}
                  data-agent-hidden
                >
                  {narrow ? 'Paste' : 'Paste from Cloud Foundry'}
                </Button>
              )}
              <Button
                icon="add"
                design="Transparent"
                title="Add Application"
                accessibleName="Add Application"
                disabled={apps.length >= GUIDED_LIMITS.apps}
                onClick={() =>
                  answer({
                    apps: [...apps, { name: '', instances: 1, memoryMb: 1024 }],
                  })
                }
              >
                {!narrow && 'Add'}
              </Button>
            </div>
            <Table
              accessibleName="Applications"
              overflowMode="Popin"
              headerRow={
                <TableHeaderRow sticky>
                  <TableHeaderCell minWidth="12rem" importance={3}>
                    Application
                  </TableHeaderCell>
                  <TableHeaderCell width="11rem" importance={2}>
                    Instances
                  </TableHeaderCell>
                  <TableHeaderCell width="9rem" importance={1}>
                    Memory Each
                  </TableHeaderCell>
                  <TableHeaderCell
                    width="6.5rem"
                    horizontalAlign="End"
                    importance={0}
                  >
                    Total
                  </TableHeaderCell>
                  <TableHeaderCell width="3rem">
                    <span className="visually-hidden">Remove</span>
                  </TableHeaderCell>
                </TableHeaderRow>
              }
            >
              {apps.map((app, index) => (
                <TableRow key={rowKeys[index]} rowKey={rowKeys[index]}>
                  <TableCell>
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
                  </TableCell>
                  <TableCell>
                    <NumberInput
                      id={`guided-app-${index}-instances`}
                      value={app.instances}
                      setValue={(instances) => setApp(index, { instances })}
                      min={GUIDED_LIMITS.instances.min}
                      max={GUIDED_LIMITS.instances.max}
                      step={GUIDED_LIMITS.instances.step}
                      accessibleName={`Instances of application ${index + 1}`}
                    />
                  </TableCell>
                  <TableCell>
                    <Select
                      id={`guided-app-${index}-memory`}
                      className="guided-app-memory"
                      accessibleName={`Memory of one instance of application ${index + 1}`}
                      value={String(app.memoryMb)}
                      options={MEMORY_OPTIONS}
                      onChange={(value) =>
                        setApp(index, { memoryMb: Number(value) })
                      }
                    />
                  </TableCell>
                  <TableCell horizontalAlign="End">
                    <Text className="guided-app-total">
                      {formatNumber(appMemoryGib(app), 2)} GiB
                    </Text>
                  </TableCell>
                  <TableCell>
                    <Button
                      icon="decline"
                      design="Transparent"
                      title="Remove application"
                      data-agent-hidden
                      accessibleName={`Remove application ${index + 1}`}
                      disabled={apps.length === 1}
                      onClick={() => remove(index)}
                    />
                  </TableCell>
                </TableRow>
              ))}
            </Table>
          </div>
        </>
      )}
      {fromCloudFoundry && (
        <ImportDialog
          open={importing}
          onClose={() => setImporting(false)}
          onUse={(imported, services) => {
            answer({
              apps: imported,
              // Added to the services already known, never replacing them.
              services: BACKING_SERVICES.map(({ id }) => id).filter(
                (id) => answers.services.includes(id) || services.includes(id),
              ),
            });
            setImporting(false);
          }}
        />
      )}
    </div>
  );
}

// Step 3: whether the load peaks, and how much more capacity a peak needs.
export function PeakStep({ answers, answer }: StepProps) {
  const plan = useAtomValue(guidedPlanAtom);
  const steady = answers.peakFactor === 1;

  // The follow-up question appears below the fold on a short screen: bring it
  // into view when a choice makes it appear.
  const wasSteady = useRef(steady);
  useEffect(() => {
    let frame = 0;
    if (wasSteady.current && !steady) {
      // After the field is laid out, or its height is not known yet.
      frame = requestAnimationFrame(() => scrollToElement('guided-peak'));
    }
    wasSteady.current = steady;
    return () => cancelAnimationFrame(frame);
  }, [steady]);

  return (
    <div className="guided-step">
      <Title level="H2" size="H4">
        3. Busy Times
      </Title>
      <Text className="guided-help">
        How does the load of your applications change over a month?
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
          <Field label={PEAK_LABEL}>
            <GuidedChoice
              label={PEAK_LABEL}
              options={PEAK_FACTORS.map((factor) => ({
                value: String(factor),
                label: `${formatNumber(factor, 1)}×`,
              }))}
              value={String(answers.peakFactor)}
              onChange={(value) => answer({ peakFactor: Number(value) })}
            />
          </Field>
          {plan && fitsWithoutScaling(answers, plan) && (
            <MessageStrip design="Information" hideCloseButton>
              {plan.nodes === 1
                ? 'Your machine already has room for this peak, so the cluster keeps one size.'
                : `Your ${plan.nodes} machines already have room for this peak, so the cluster keeps one size.`}
            </MessageStrip>
          )}
          {plan && !fitsWithoutScaling(answers, plan) && (
            <Text className="guided-help">
              Kyma adds machines when load grows and removes them afterwards:
              from {plan.nodes} to {guidedPeakNodes(answers, plan)} here. You
              pay for the added ones only while they run.
            </Text>
          )}
        </div>
      )}
    </div>
  );
}

// Step 4: data on disk, the Kyma modules, and the legacy Redis cache. (Bound SAP BTP services
// change nothing in the price, so they are noted on the estimate instead.)
export function ExtrasStep({ answers, answer }: StepProps) {
  const hours = useAtomValue(timeConsumptionState);
  // Segments do not fit a phone: a select and two radio buttons do.
  const phone = useMediaQuery('(max-width: 600px)');
  const customData = !DATA_CHOICES_GIB.includes(answers.dataGib);
  const plan = useAtomValue(guidedPlanAtom);
  const nodes = plan?.nodes ?? config.nodeConfig.AutoScalerMin.Min;
  const saved =
    clusterReservedGib(nodes, 'default') - clusterReservedGib(nodes, 'minimal');

  const selectData = (value: string) => {
    const changes = dataChange(customData, value);
    if (changes) answer(changes);
  };
  const selectModules = (value: string) => {
    const changes = modulesChange(value);
    if (changes) answer(changes);
  };

  return (
    <div className="guided-step">
      <Title level="H2" size="H4">
        4. Data and Modules
      </Title>
      <div className="guided-field">
        <Field label={DATA_LABEL}>
          {phone ? (
            <Select
              className="guided-select"
              accessibleName={DATA_LABEL}
              options={DATA_OPTIONS}
              value={customData ? 'other' : String(answers.dataGib)}
              onChange={selectData}
            />
          ) : (
            <GuidedChoice
              label={DATA_LABEL}
              options={DATA_OPTIONS}
              value={customData ? 'other' : String(answers.dataGib)}
              onChange={selectData}
            />
          )}
        </Field>
        {customData && (
          <NumberInput
            id="guided-data"
            value={answers.dataGib}
            setValue={(dataGib) => answer({ dataGib })}
            min={GUIDED_LIMITS.dataGib.min}
            max={GUIDED_LIMITS.dataGib.max}
            step={config.Storage.Step}
            snapStep={GUIDED_LIMITS.dataGib.step}
            unit="GiB"
            accessibleName="Custom application data in GiB"
          />
        )}
        <Text className="guided-help">
          Only volumes your applications mount.{' '}
          {answers.dataGib > 0 &&
            `Billed in blocks of ${config.Storage.Step} GiB, on top of the ${CLUSTER_DATA_GIB} GiB the cluster keeps for itself at no cost.`}
        </Text>
      </div>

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
            : `Without Istio and API Gateway the cluster keeps about ${formatNumber(saved, 2)} GiB more for your applications, but they cannot be exposed with API Rules.`}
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
          options={tiers.map(({ key, storageGib }) => ({
            value: key,
            label: storageGib ? key : 'Not using it',
            additionalText: storageGib
              ? `${storageGib} GiB · ${formatCU(calculateAdditionalCosts({ redisStorageGib: storageGib, timeConsumption: hours }))}`
              : undefined,
          }))}
        />
      </Field>
    </div>
  );
}

export interface StepDefinition {
  title: string;
  content: (props: StepProps) => ReactNode;
}

// Steps 2 to 4 of the wizard; step 1 (the starting point) is in GuidedStart.
export const STEPS: StepDefinition[] = [
  { title: 'Applications', content: AppsStep },
  { title: 'Busy Times', content: PeakStep },
  { title: 'Data and Modules', content: ExtrasStep },
];
