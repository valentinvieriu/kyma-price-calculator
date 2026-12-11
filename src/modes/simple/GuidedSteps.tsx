import { CSSProperties, ReactNode, useEffect, useRef, useState } from 'react';
import { useAtomValue } from 'jotai';
import {
  Button,
  Input,
  Label,
  List,
  ListItemStandard,
  MessageStrip,
  Option,
  RadioButton,
  SegmentedButton,
  SegmentedButtonItem,
  Select,
  Table,
  TableCell,
  TableHeaderCell,
  TableHeaderRow,
  TableRow,
  Text,
  Toolbar,
  ToolbarButton,
  ToolbarSpacer,
  Title,
} from '@ui5/webcomponents-react';
import config from '../../config.json';
import HelpLink from '../../components/common/HelpLink';
import NumberInput from '../../components/common/NumberInput';
import useMediaQuery from '../../components/common/useMediaQuery';
import calculateAdditionalCosts from '../../calculatorFunctions/additionalConfig/calculateAdditionalCosts';
import { timeConsumptionState } from '../../state/additionalConfig/timeConsumptionState';
import { LOAD_PROFILES } from '../../state/nodes/loadProfiles';
import { formatCU, formatNumber, plural } from '../../utils/format';
import { appColor } from '../../components/Cluster/ClusterPicture';
import {
  clusterReservedGib,
  KymaModules,
} from '../../components/Cluster/planCluster';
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
  totalMemoryGib,
} from './guidedState';
import ImportDialog from './ImportDialog';

const tiers = config.RedisCosts.Tiers;
const NO_REDIS = tiers[0].key;
const DATA_CHOICES_GIB = [0, 50, 100, 250, 500];
const MODULE_CHOICES: { value: KymaModules; label: string }[] = [
  { value: 'default', label: 'Default' },
  { value: 'minimal', label: 'SAP BTP Operator Only' },
];

// One unit everywhere: Cloud Foundry's "1G" is a GiB.
const memoryLabel = (mb: number) =>
  mb < 1024 ? `${mb} MiB` : `${formatNumber(mb / 1024)} GiB`;

// Listed memory in whole GiB, to carry over to the total.
const wholeGib = (answers: GuidedAnswers) =>
  Math.min(
    GUIDED_LIMITS.memoryGib.max,
    Math.max(GUIDED_LIMITS.memoryGib.min, Math.ceil(totalMemoryGib(answers))),
  );

interface StepProps {
  answers: GuidedAnswers;
  answer: (changes: Partial<GuidedAnswers>) => void;
}

// Which wizard step answers what, for "Edit" in the summary.
export const STEP = { start: 0, apps: 1, peaks: 2, extras: 3 } as const;

// The value of the segment or list item a selection event reports.
const chosen = (items: HTMLElement[]) => items[0]?.dataset.value;

// Step 2: what runs. A list like the one Cloud Foundry shows, or just the
// total for those who only know that.
export function AppsStep({ answers, answer }: StepProps) {
  const { apps } = answers;
  const [importing, setImporting] = useState(false);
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
      <SegmentedButton
        accessibleName="How to size the applications"
        onSelectionChange={(event) => {
          const sizing = chosen(event.detail.selectedItems);
          if (sizing === 'total' && answers.sizing !== 'total') {
            answer({ sizing: 'total', memoryGib: wholeGib(answers) });
          } else if (sizing === 'apps' && answers.sizing !== 'apps') {
            answer({ sizing: 'apps' });
          }
        }}
      >
        <SegmentedButtonItem
          data-value="apps"
          selected={answers.sizing === 'apps'}
        >
          List Applications
        </SegmentedButtonItem>
        <SegmentedButtonItem
          data-value="total"
          selected={answers.sizing === 'total'}
        >
          Total Memory
        </SegmentedButtonItem>
      </SegmentedButton>

      {answers.sizing === 'total' ? (
        <div className="guided-field">
          <Label for="guided-memory">
            Memory of All Running Instances Together
          </Label>
          <NumberInput
            id="guided-memory"
            value={answers.memoryGib}
            setValue={(memoryGib) => answer({ memoryGib })}
            min={GUIDED_LIMITS.memoryGib.min}
            max={GUIDED_LIMITS.memoryGib.max}
            step={8}
            snapStep={GUIDED_LIMITS.memoryGib.step}
            unit="GiB in total"
            accessibleName="Memory your applications use in total"
          />
        </div>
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
            <Toolbar
              design="Solid"
              accessibleName="Applications actions"
              className="guided-table-toolbar"
            >
              <Title level="H3" size="H6" className="guided-table-title">
                {`Applications (${apps.length})`}
              </Title>
              <ToolbarSpacer />
              {fromCloudFoundry && (
                <ToolbarButton
                  icon="upload"
                  design="Default"
                  text={narrow ? 'Paste' : 'Paste from Cloud Foundry'}
                  tooltip="Paste from Cloud Foundry"
                  accessibleName="Paste from Cloud Foundry"
                  onClick={() => setImporting(true)}
                />
              )}
              <ToolbarButton
                icon="add"
                design="Transparent"
                text={narrow ? undefined : 'Add'}
                tooltip="Add Application"
                accessibleName="Add Application"
                disabled={apps.length >= GUIDED_LIMITS.apps}
                onClick={() =>
                  answer({
                    apps: [...apps, { name: '', instances: 1, memoryMb: 1024 }],
                  })
                }
              />
            </Toolbar>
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
                  <TableHeaderCell width="3rem" popinHidden>
                    <span className="guided-visually-hidden">Remove</span>
                  </TableHeaderCell>
                </TableHeaderRow>
              }
            >
              {apps.map((app, index) => (
                <TableRow key={index} rowKey={String(index)}>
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
                      onChange={(event) => {
                        const memoryMb = Number(
                          event.detail.selectedOption.value,
                        );
                        if (memoryMb) setApp(index, { memoryMb });
                      }}
                    >
                      {MEMORY_OPTIONS_MB.map((mb) => (
                        <Option key={mb} value={String(mb)}>
                          {memoryLabel(mb)}
                        </Option>
                      ))}
                    </Select>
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
                      tooltip="Remove application"
                      accessibleName={`Remove application ${index + 1}`}
                      disabled={apps.length === 1}
                      onClick={() =>
                        answer({ apps: apps.filter((_, i) => i !== index) })
                      }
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
  const followUp = useRef<HTMLDivElement>(null);
  const wasSteady = useRef(steady);
  useEffect(() => {
    let frame = 0;
    if (wasSteady.current && !steady) {
      const reduced = window.matchMedia?.(
        '(prefers-reduced-motion: reduce)',
      ).matches;
      // After the field is laid out, or its height is not known yet.
      frame = requestAnimationFrame(() =>
        followUp.current?.scrollIntoView?.({
          block: 'center',
          behavior: reduced ? 'auto' : 'smooth',
        }),
      );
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
      <List
        className="guided-list-choice"
        selectionMode="Single"
        accessibleName="Load"
        onSelectionChange={(event) => {
          const value = chosen(event.detail.selectedItems);
          if (value === undefined) return;
          if (value === 'steady') {
            answer({ peakFactor: 1 });
          } else {
            answer({
              loadPercent: Number(value),
              peakFactor: steady ? 2 : answers.peakFactor,
            });
          }
        }}
      >
        <ListItemStandard
          data-value="steady"
          selected={steady}
          wrappingType="Normal"
          description="About the same load around the clock. The cluster keeps one size."
        >
          Steady
        </ListItemStandard>
        {LOAD_PROFILES.filter(({ percent }) => percent > 0).map(
          ({ label, percent, description }) => (
            <ListItemStandard
              key={percent}
              data-value={String(percent)}
              wrappingType="Normal"
              selected={!steady && answers.loadPercent === percent}
              description={description}
            >
              {label}
            </ListItemStandard>
          ),
        )}
      </List>
      {!steady && (
        <div className="guided-field" ref={followUp}>
          <Label id="guided-peak-label">
            How Much Capacity Does a Peak Need, Compared with Normal?
          </Label>
          <SegmentedButton
            accessibleNameRef="guided-peak-label"
            onSelectionChange={(event) => {
              const factor = Number(chosen(event.detail.selectedItems));
              if (factor) answer({ peakFactor: factor });
            }}
          >
            {PEAK_FACTORS.map((factor) => (
              <SegmentedButtonItem
                key={factor}
                data-value={String(factor)}
                selected={answers.peakFactor === factor}
              >
                {`${formatNumber(factor, 1)}×`}
              </SegmentedButtonItem>
            ))}
          </SegmentedButton>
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

  const selectData = (value: string | undefined) => {
    if (value === 'other') {
      if (!customData) answer({ dataGib: 1000 });
    } else if (value !== undefined) {
      answer({ dataGib: Number(value) });
    }
  };
  const selectModules = (value: string | undefined) => {
    if (value === 'default' || value === 'minimal') answer({ modules: value });
  };

  return (
    <div className="guided-step">
      <Title level="H2" size="H4">
        4. Data and Modules
      </Title>
      <div className="guided-field">
        <Label id="guided-data-label">
          Data Your Applications Keep on Disk
        </Label>
        {phone ? (
          <Select
            className="guided-select"
            accessibleNameRef="guided-data-label"
            value={customData ? 'other' : String(answers.dataGib)}
            onChange={(event) => selectData(event.detail.selectedOption.value)}
          >
            {DATA_CHOICES_GIB.map((gib) => (
              <Option key={gib} value={String(gib)}>
                {gib === 0 ? 'None' : `${gib} GiB`}
              </Option>
            ))}
            <Option value="other">Other</Option>
          </Select>
        ) : (
          <SegmentedButton
            accessibleNameRef="guided-data-label"
            onSelectionChange={(event) =>
              selectData(chosen(event.detail.selectedItems))
            }
          >
            {DATA_CHOICES_GIB.map((gib) => (
              <SegmentedButtonItem
                key={gib}
                data-value={String(gib)}
                selected={answers.dataGib === gib}
              >
                {gib === 0 ? 'None' : `${gib} GiB`}
              </SegmentedButtonItem>
            ))}
            <SegmentedButtonItem data-value="other" selected={customData}>
              Other
            </SegmentedButtonItem>
          </SegmentedButton>
        )}
        {customData && (
          <NumberInput
            id="guided-data"
            value={answers.dataGib}
            setValue={(dataGib) => answer({ dataGib })}
            min={GUIDED_LIMITS.dataGib.min}
            max={GUIDED_LIMITS.dataGib.max}
            step={32}
            snapStep={GUIDED_LIMITS.dataGib.step}
            unit="GiB"
            accessibleName="Data your applications keep on disk"
          />
        )}
        <Text className="guided-help">
          Only volumes your applications mount.{' '}
          {answers.dataGib > 0 &&
            `Billed in blocks of ${config.Storage.Step} GiB, on top of the ${CLUSTER_DATA_GIB} GiB the cluster keeps for itself at no cost.`}
        </Text>
      </div>

      <div className="guided-field">
        <Label id="guided-modules-label">Kyma Modules</Label>
        {phone ? (
          // Two stacked radio buttons keep the full name of the option, which
          // short segment labels would have to drop.
          <div role="radiogroup" aria-labelledby="guided-modules-label">
            {MODULE_CHOICES.map(({ value, label }) => (
              <RadioButton
                key={value}
                name="guided-modules"
                text={label}
                checked={answers.modules === value}
                onChange={() => selectModules(value)}
              />
            ))}
          </div>
        ) : (
          <SegmentedButton
            accessibleNameRef="guided-modules-label"
            onSelectionChange={(event) =>
              selectModules(chosen(event.detail.selectedItems))
            }
          >
            {MODULE_CHOICES.map(({ value, label }) => (
              <SegmentedButtonItem
                key={value}
                data-value={value}
                selected={answers.modules === value}
              >
                {label}
              </SegmentedButtonItem>
            ))}
          </SegmentedButton>
        )}
        <Text className="guided-help">
          {answers.modules === 'default'
            ? 'Istio, API Gateway and SAP BTP Operator. Istio also runs on every machine.'
            : `Without Istio and API Gateway the cluster keeps about ${formatNumber(saved, 2)} GiB more for your applications, but they cannot be exposed with API Rules.`}
        </Text>
      </div>

      <div className="guided-field guided-legacy">
        <Label for="guided-redis">
          Redis Cache Provisioned by Kyma (Legacy)
        </Label>
        <Text className="guided-help">
          Kyma&apos;s own Redis cache was a temporary offering and is kept for
          clusters that already use it. For anything new, use the Redis service
          on SAP BTP instead. If you have one today, add it here so the estimate
          matches your bill. <HelpLink docKey="redis">Redis tiers</HelpLink>
        </Text>
        <Select
          id="guided-redis"
          className="guided-select"
          accessibleName="Redis cache provisioned by Kyma"
          value={answers.redisTier}
          onChange={(event) => {
            const redisTier = event.detail.selectedOption.value;
            if (redisTier) answer({ redisTier });
          }}
        >
          {tiers.map(({ key, storageGib }) => (
            <Option
              key={key}
              value={key}
              additionalText={
                storageGib
                  ? `${storageGib} GiB · ${formatCU(calculateAdditionalCosts({ redisStorageGib: storageGib, timeConsumption: hours }))}`
                  : undefined
              }
            >
              {storageGib ? key : 'Not using it'}
            </Option>
          ))}
        </Select>
      </div>
    </div>
  );
}

export interface RecapLine {
  // Which wizard step answers it, to go back to.
  section: number;
  label: string;
  value: string;
  // The answer is "nothing": shown quietly.
  none?: boolean;
}

// What each section was answered with, for the result.
export function recap(answers: GuidedAnswers): RecapLine[] {
  const instances = answers.apps.reduce((sum, app) => sum + app.instances, 0);
  const profile = LOAD_PROFILES.find(
    ({ percent }) => percent === answers.loadPercent,
  );
  return [
    {
      section: STEP.apps,
      label: 'What You Run',
      value:
        answers.sizing === 'total'
          ? `${formatNumber(answers.memoryGib)} GiB of memory in total`
          : `${plural(answers.apps.length, 'application')} · ${plural(instances, 'instance')} · ${formatNumber(totalMemoryGib(answers), 2)} GiB`,
    },
    {
      section: STEP.peaks,
      label: 'Busy Times',
      value:
        answers.peakFactor === 1
          ? 'Steady load, one cluster size'
          : `${profile?.label ?? 'Peaks'} · up to ${formatNumber(answers.peakFactor, 1)}× capacity${fitsWithoutScaling(answers) ? ' · fits without scaling' : ''}`,
    },
    {
      section: STEP.extras,
      label: 'Data',
      value:
        answers.dataGib > 0
          ? `${formatNumber(answers.dataGib)} GiB on disk`
          : 'No data on disk',
      none: answers.dataGib <= 0,
    },
    {
      section: STEP.extras,
      label: 'Kyma Modules',
      value:
        answers.modules === 'minimal'
          ? 'SAP BTP Operator Only'
          : 'Istio, API Gateway and SAP BTP Operator',
      none: answers.modules === 'default',
    },
    // Bound services are in the Not Included card; only the tier is an answer.
    ...(answers.redisTier !== NO_REDIS
      ? [
          {
            section: STEP.extras,
            label: 'Kyma Redis (Legacy)',
            value: answers.redisTier,
          },
        ]
      : []),
  ];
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
