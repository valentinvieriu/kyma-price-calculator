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
import { formatAverage } from '../../utils/format';
import Field from '../common/Field';
import NumberInput from '../common/NumberInput';

const CUSTOM = 'custom';
const { TimeAtMax } = config;
const options = [
  ...LOAD_PROFILES.map(({ label, description, percent }) => ({
    label,
    description,
    value: String(percent),
    additionalText: `${percent} %`,
  })),
  { value: CUSTOM, label: 'Custom' },
];

interface Props {
  id: string;
  poolTitle: string;
  percent: number;
  hours: number;
  setPercent: (percent: number) => void;
}

export default function LoadProfileField({
  id,
  poolTitle,
  percent,
  hours,
  setPercent,
}: Props) {
  // A custom share can match a preset. Keep editing it until a preset is
  // chosen or a different share arrives from Reset, Undo or a shared link.
  const [customShare, setCustomShare] = useState<number | null>(null);
  if (customShare !== null && customShare !== percent) setCustomShare(null);
  const profile = loadProfile(percent);
  const isCustom = customShare === percent || !profile;
  const atMax = formatAverage(
    hoursAtMax(hours, percent),
    useAtomValue(costPrecisionAtom),
  );
  const label = `${poolTitle} Estimated Load`;

  return (
    <Field
      label="Estimated Load"
      htmlFor={`${id}-load`}
      hintSubject={label}
      hint="How long the pool runs at its maximum. Billing counts node-hours, so this share sets the estimate between the minimum and the maximum."
      note={`${atMax} of ${hours} h at maximum`}
    >
      <Select
        id={`${id}-load`}
        className="load-profile-select"
        accessibleName={label}
        options={options}
        value={isCustom ? CUSTOM : String(percent)}
        onChange={(value) => {
          setCustomShare(value === CUSTOM ? percent : null);
          if (value !== CUSTOM) setPercent(Number(value));
        }}
      />
      {isCustom ? (
        <NumberInput
          id={`${id}-load-percent`}
          value={percent}
          setValue={(next) => {
            setCustomShare(next);
            setPercent(next);
          }}
          min={TimeAtMax.Min}
          max={TimeAtMax.Max}
          step={TimeAtMax.Step}
          unit="% at maximum"
          accessibleName={`${poolTitle} Share of Time at Maximum`}
        />
      ) : (
        <span className="load-profile-description">{profile.description}</span>
      )}
    </Field>
  );
}
