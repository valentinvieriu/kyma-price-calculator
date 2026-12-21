import { formatNumber } from '../../utils/format';
import { canScaleOut } from './machineSetupState';

// Hours of the running time a pool spends at its maximum, at a load share.
export const hoursAtMax = (hours: number, percent: number) =>
  (hours * percent) / 100;

// How much of the running hours a pool spends at its maximum node count.
// Billing is linear in node-hours, so any load pattern reduces to this one
// share: the pool averages min + (max − min) × share nodes.
export interface LoadProfile {
  label: string;
  percent: number;
  description: string;
  peakDays: 0 | 5 | 7;
  peakHours: number;
}

// Guided and the pool previews illustrate the same week. Only the share
// enters the estimate, regardless of the actual distribution of busy hours.
function weeklyProfile(
  label: string,
  percent: number,
  peakDays: LoadProfile['peakDays'],
): LoadProfile {
  const peakHours = peakDays ? hoursAtMax(7 * 24, percent) / peakDays : 0;
  const when =
    peakDays === 5
      ? 'a day on weekdays in a month'
      : 'a day, every day of a month';
  return {
    label,
    percent,
    peakDays,
    peakHours,
    description: peakDays
      ? `About ${formatNumber(percent)} % of running hours at maximum, e.g. ${formatNumber(peakHours, 0)} hours ${when}`
      : 'Stays at the minimum for all running hours',
  };
}

// "Steady" is the default and the same word Guided uses: a new estimate
// starts at the pool's minimum, the price of the smallest cluster, in every
// mode. The maximum still shows how far autoscaling could take it.
export const LOAD_PROFILES: LoadProfile[] = [
  weeklyProfile('Steady', 0, 0),
  weeklyProfile('Daily peaks', 12, 5),
  weeklyProfile('Business hours', 30, 5),
  weeklyProfile('Heavy use', 60, 7),
];

export const loadProfile = (percent: number) =>
  LOAD_PROFILES.find((profile) => profile.percent === percent);

// "Daily peaks" for a profile, "20 % at maximum" for a custom share.
export function loadProfileLabel(percent: number): string {
  return loadProfile(percent)?.label ?? `${percent} % at maximum`;
}

export function averageNodes(min: number, max: number, percent: number) {
  return min + ((Math.max(min, max) - min) * percent) / 100;
}

// One label for the pools that can scale: their shared profile, or a hint
// that it differs per pool.
export function poolsLoadLabel(
  pools: {
    minAutoscaler: number;
    maxAutoscaler: number;
    loadPercent: number;
  }[],
): string {
  const labels = new Set(
    pools
      .filter(canScaleOut)
      .map(({ loadPercent }) => loadProfileLabel(loadPercent)),
  );
  return labels.size === 1 ? [...labels][0] : 'Set per pool';
}
