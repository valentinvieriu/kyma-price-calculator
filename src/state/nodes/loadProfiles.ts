import { canScaleOut } from './machineSetupState';

// How much of the running hours a pool spends at its maximum node count.
// Billing is linear in node-hours, so any load pattern reduces to this one
// share: the pool averages min + (max − min) × share nodes.
export interface LoadProfile {
  label: string;
  percent: number;
  description: string;
}

// "Steady" is the default and the same word Guided uses: a new estimate
// starts at the pool's minimum, the price of the smallest cluster, in every
// mode. The maximum still shows how far autoscaling could take it.
export const LOAD_PROFILES: LoadProfile[] = [
  {
    label: 'Steady',
    percent: 0,
    description: 'Stays at the minimum; scales out only for rare spikes',
  },
  {
    label: 'Daily peaks',
    percent: 12,
    description:
      'About 12 % of running hours at maximum, e.g. 4 hours a day on weekdays in a month',
  },
  {
    label: 'Business hours',
    percent: 30,
    description:
      'About 30 % of running hours at maximum, e.g. 10 hours a day on weekdays in a month',
  },
  {
    label: 'Heavy use',
    percent: 60,
    description:
      'About 60 % of running hours at maximum, e.g. 14 hours a day, every day of a month',
  },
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

// Hours of the running time a pool spends at its maximum, at a load share.
export const hoursAtMax = (hours: number, percent: number) =>
  (hours * percent) / 100;
