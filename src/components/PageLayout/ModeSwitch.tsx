import { useAtom } from 'jotai';
import { MODE_INFO, SWITCHABLE_MODES } from '../../modes/modes';
import { modeAtom } from '../../state/modeState';
import Select from '../../ui/fields/Select';

const options = SWITCHABLE_MODES.map((value) => ({
  value,
  label: MODE_INFO[value].label,
}));

export default function ModeSwitch({ slot }: { slot: string }) {
  const [mode, setMode] = useAtom(modeAtom);

  return (
    <Select
      id="mode-switch"
      slot={slot}
      className="mode-select"
      accessibleName="Calculator mode"
      options={options}
      value={mode}
      onChange={(value: string) => {
        // Linked explanations share the model but never appear in this switch.
        const next = SWITCHABLE_MODES.find((option) => option === value);
        if (next) setMode(next);
      }}
    />
  );
}
