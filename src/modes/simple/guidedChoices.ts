import { KymaModules } from '../../calculatorFunctions/sizing/planCluster';
import { formatNumber } from '../../utils/format';
import { GUIDED_LIMITS, GuidedAnswers, totalMemoryGib } from './guidedState';

export const MODULE_CHOICES: { value: KymaModules; label: string }[] = [
  { value: 'default', label: 'Default' },
  { value: 'minimal', label: 'SAP BTP Operator Only' },
];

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
