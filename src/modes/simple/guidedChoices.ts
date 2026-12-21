import { KymaModules } from '../../calculatorFunctions/sizing/planCluster';
import { formatNumber } from '../../utils/format';
import { type GuidedAnswers } from './guidedState';

export const MODULE_CHOICES: { value: KymaModules; label: string }[] = [
  { value: 'default', label: 'Default' },
  { value: 'minimal', label: 'SAP BTP Operator Only' },
];

// One unit everywhere: Cloud Foundry's "1G" is a GiB.
export const memoryLabel = (mb: number) =>
  mb < 1024 ? `${mb} MiB` : `${formatNumber(mb / 1024)} GiB`;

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

export function modulesChange(
  value: string | undefined,
): Partial<GuidedAnswers> | null {
  return value === 'default' || value === 'minimal' ? { modules: value } : null;
}
