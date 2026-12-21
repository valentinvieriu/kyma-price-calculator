import { useState } from 'react';
import { useAtomValue } from 'jotai';
import { Icon } from '@ui5/webcomponents-react/Icon';
import LineMicroChart from '../../ui/charts/LineMicroChart';
import Select from '../../ui/fields/Select';
import config from '../../config.json';
import {
  averageNodes,
  hoursAtMax,
  LOAD_PROFILES,
  loadProfile,
  type LoadProfile,
} from '../../state/nodes/loadProfiles';
import { costPrecisionAtom } from '../../state/displaySettings';
import {
  canScaleOut,
  type MachineSetup,
} from '../../state/nodes/machineSetupState';
import { formatAverage, formatNumber, plural } from '../../utils/format';
import Field from '../common/Field';
import NumberInput from '../common/NumberInput';
import './LoadProfileField.css';

const CUSTOM = 'custom';
const { TimeAtMax } = config;
const DAY_LABELS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

// Centre the example peaks in each day. The width of each peak reflects
// the unrounded hours, even when the option describes them in whole hours.
function LoadWeek({
  profile,
  showDays,
}: {
  profile: LoadProfile;
  showDays?: boolean;
}) {
  const { peakDays, peakHours } = profile;
  const points = [{ x: 0, y: 0 }];
  for (let day = 0; day < peakDays; day++) {
    const start = day * 24 + (24 - peakHours) / 2;
    points.push({ x: start, y: 1 }, { x: start + peakHours, y: 0 });
  }
  points.push({ x: DAY_LABELS.length * 24, y: 0 });

  return (
    <LineMicroChart
      points={points}
      valueRange={[0, 1]}
      interpolation="step"
      periodLabels={showDays ? DAY_LABELS : undefined}
      accessibleName={null}
    />
  );
}

function loadOptions(min: string, max: string) {
  return [
    ...LOAD_PROFILES.map((profile) => ({
      label: profile.label,
      value: String(profile.percent),
      additionalText: `${formatNumber(profile.percent)} % at maximum`,
      description: profile.peakDays
        ? `About ${formatNumber(profile.peakHours, 0)} h at ${max} each ${profile.peakDays === 5 ? 'weekday' : 'day'}.`
        : `Stays at ${min} for all running hours.`,
      preview: <LoadWeek profile={profile} showDays />,
    })),
    {
      value: CUSTOM,
      label: 'Custom',
      additionalText: `${formatNumber(TimeAtMax.Min)}–${formatNumber(TimeAtMax.Max)} % at maximum`,
      description: `Enter the share of running hours at ${max}.`,
      preview: <Icon name="edit" mode="Decorative" />,
    },
  ];
}

interface Props {
  id: string;
  poolTitle: string;
  machine: MachineSetup;
  hours: number;
  setPercent: (percent: number) => void;
}

export default function LoadProfileField({
  id,
  poolTitle,
  machine,
  hours,
  setPercent,
}: Props) {
  const { loadPercent: percent, minAutoscaler, maxAutoscaler } = machine;
  // A custom share can match a preset. Keep editing it until a preset is
  // chosen or a different share arrives from Reset, Undo or a shared link.
  const [customShare, setCustomShare] = useState<number | null>(null);
  if (customShare !== null && customShare !== percent) setCustomShare(null);
  const precision = useAtomValue(costPrecisionAtom);
  if (!canScaleOut(machine)) return null;

  const profile = loadProfile(percent);
  const isCustom = customShare === percent || !profile;
  const min = plural(minAutoscaler, 'node');
  const max = plural(maxAutoscaler, 'node');
  const average = averageNodes(minAutoscaler, maxAutoscaler, percent);
  const label = `${poolTitle} Estimated Load`;
  const result =
    !isCustom && percent === 0
      ? `${formatNumber(hours)} h at ${min}`
      : `${formatAverage(hoursAtMax(hours, percent), precision)} h at ${max}`;

  return (
    <Field
      label="Estimated Load"
      className={isCustom ? 'pool-load pool-load-custom' : 'pool-load'}
      htmlFor={`${id}-load`}
      hintSubject={label}
      hint={
        <>
          The estimate assumes {max} for {formatNumber(percent)} % of running
          hours and {min} for the rest. That averages {plural(average, 'node')}{' '}
          over {plural(hours, 'hour')}. Your autoscaling settings stay the same.
        </>
      }
      note={
        <>
          {!isCustom && (
            <span className="pool-load-share">
              <LoadWeek profile={profile} />
              {percent === 0
                ? 'At minimum'
                : `${formatNumber(percent)} % at maximum`}{' '}
            </span>
          )}
          <span>{result}</span>
        </>
      }
    >
      <Select
        id={`${id}-load`}
        accessibleName={label}
        options={loadOptions(min, max)}
        value={isCustom ? CUSTOM : String(percent)}
        onChange={(value) => {
          setCustomShare(value === CUSTOM ? percent : null);
          if (value !== CUSTOM) setPercent(Number(value));
        }}
      />
      {isCustom && (
        <NumberInput
          id={`${id}-load-percent`}
          centered
          value={percent}
          setValue={(next) => {
            setCustomShare(next);
            setPercent(next);
          }}
          min={TimeAtMax.Min}
          max={TimeAtMax.Max}
          step={TimeAtMax.Step}
          unit="%"
          accessibleName={`${poolTitle} Share of Time at Maximum`}
        />
      )}
    </Field>
  );
}
