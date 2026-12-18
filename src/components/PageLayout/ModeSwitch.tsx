import { useAtom } from 'jotai';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@ui-sdk/react/segmented-control';
import { MODE_INFO, SWITCHABLE_MODES } from '../../modes/modes';
import { modeAtom } from '../../state/modeState';
import Select from '../../ui/fields/Select';
import useMediaQuery from '../common/useMediaQuery';

const options = SWITCHABLE_MODES.map((value) => ({
  value,
  label: MODE_INFO[value].label,
}));

export default function ModeSwitch({ slot }: { slot: string }) {
  const [mode, setMode] = useAtom(modeAtom);
  const phone = useMediaQuery('(max-width: 600px)');

  // Linked explanations share the model but never appear in this switch.
  const choose = (value: string | null) => {
    const next = SWITCHABLE_MODES.find((option) => option === value);
    if (!next) return false;
    setMode(next);
    return true;
  };

  if (phone) {
    return (
      <Select
        id="mode-switch"
        slot={slot}
        className="mode-select"
        accessibleName="Calculator mode"
        options={options}
        value={mode}
        onChange={choose}
      />
    );
  }

  return (
    <SegmentedControl
      id="mode-switch"
      slot={slot}
      className="kpc-segments"
      aria-label="Calculator mode"
      value={mode}
      onValueChange={(value, details) => {
        if (!choose(value)) details.cancel();
      }}
    >
      {options.map(({ value, label }) => (
        <SegmentedControlItem key={value} value={value}>
          {label}
        </SegmentedControlItem>
      ))}
    </SegmentedControl>
  );
}
