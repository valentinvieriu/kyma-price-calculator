import { useState } from 'react';
import { useAtomValue } from 'jotai';
import Select from '../../ui/fields/Select';
import config from '../../config.json';
import {
  hoursAtMax,
  LOAD_PROFILES,
  loadProfile,
} from '../../state/nodes/loadProfiles';
import { costPrecisionAtom } from '../../state/displaySettings';
import {
  canScaleOut,
  type MachineSetup,
} from '../../state/nodes/machineSetupState';
import { formatAverage, formatNumber, plural } from '../../utils/format';
import Field from '../common/Field';
import NumberInput from '../common/NumberInput';

const CUSTOM = 'custom';
const { TimeAtMax } = config;
const options = [
  ...LOAD_PROFILES.map(({ label, description, percent }) => ({
    label,
    description,
    value: String(percent),
    additionalText: `${formatNumber(percent)} %`,
  })),
  { value: CUSTOM, label: 'Custom' },
];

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
  const atMax = formatAverage(hoursAtMax(hours, percent), precision);
  const label = `${poolTitle} Estimated Load`;
  const result =
    !isCustom && percent === 0
      ? `${formatNumber(hours)} h at ${plural(minAutoscaler, 'node')}`
      : `${atMax} h at ${plural(maxAutoscaler, 'node')}`;

  return (
    <Field
      label="Load"
      className={isCustom ? 'pool-load-custom' : undefined}
      htmlFor={`${id}-load`}
      hintSubject={label}
      hint={
        <>
          {!isCustom && `${profile.description}. `}
          The percentage sets how much time the pool spends at its maximum. The
          estimate uses the minimum for the remaining hours.
        </>
      }
      note={
        <>
          {!isCustom && (
            <span>
              {percent === 0
                ? 'At minimum'
                : `${formatNumber(percent)} % at maximum`}
            </span>
          )}
          <span>{result}</span>
        </>
      }
    >
      <Select
        id={`${id}-load`}
        accessibleName={label}
        options={options}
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
