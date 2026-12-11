import config from '../../config.json';
import { KymaModules } from '../../calculatorFunctions/sizing/planCluster';
import { LOAD_PROFILES } from '../../state/nodes/loadProfiles';
import { formatNumber, plural } from '../../utils/format';
import {
  fitsWithoutScaling,
  GUIDED_LIMITS,
  GuidedAnswers,
  totalMemoryGib,
} from './guidedState';

const NO_REDIS = config.RedisCosts.Tiers[0].key;

export const MODULE_CHOICES: { value: KymaModules; label: string }[] = [
  { value: 'default', label: 'Default' },
  { value: 'minimal', label: 'SAP BTP Operator Only' },
];

// Which wizard step answers what, for "Edit" in the summary.
export const STEP = { start: 0, apps: 1, peaks: 2, extras: 3 } as const;

// One unit everywhere: Cloud Foundry's "1G" is a GiB.
export const memoryLabel = (mb: number) =>
  mb < 1024 ? `${mb} MiB` : `${formatNumber(mb / 1024)} GiB`;

// Listed memory in whole GiB, to carry over to the total.
export const wholeGib = (answers: GuidedAnswers) =>
  Math.min(
    GUIDED_LIMITS.memoryGib.max,
    Math.max(GUIDED_LIMITS.memoryGib.min, Math.ceil(totalMemoryGib(answers))),
  );

// What choosing "list" or "total" changes, or null when it is the current one.
export function sizingChange(
  answers: GuidedAnswers,
  sizing: string | undefined,
): Partial<GuidedAnswers> | null {
  if (sizing === 'total' && answers.sizing !== 'total')
    return { sizing: 'total', memoryGib: wholeGib(answers) };
  if (sizing === 'apps' && answers.sizing !== 'apps') return { sizing: 'apps' };
  return null;
}

// What choosing a load in the list changes: "steady", or a share of the
// month at peak (which turns a steady load into one that peaks).
export function loadChange(
  answers: GuidedAnswers,
  value: string | undefined,
): Partial<GuidedAnswers> | null {
  if (value === undefined) return null;
  if (value === 'steady') return { peakFactor: 1 };
  return {
    loadPercent: Number(value),
    peakFactor: answers.peakFactor === 1 ? 2 : answers.peakFactor,
  };
}

// What choosing a data size changes; "other" opens a custom size once.
export function dataChange(
  customData: boolean,
  value: string | undefined,
): Partial<GuidedAnswers> | null {
  if (value === 'other') return customData ? null : { dataGib: 1000 };
  if (value === undefined) return null;
  return { dataGib: Number(value) };
}

export function modulesChange(
  value: string | undefined,
): Partial<GuidedAnswers> | null {
  return value === 'default' || value === 'minimal' ? { modules: value } : null;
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
