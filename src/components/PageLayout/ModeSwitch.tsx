import { useAtom } from 'jotai';
import { MODE_INFO, SWITCHABLE_MODES } from '../../modes/modes';
import { modeAtom } from '../../state/modeState';
import SegmentedChoice from '../../ui/fields/SegmentedChoice';
import Select from '../../ui/fields/Select';
import useMediaQuery from '../common/useMediaQuery';

const options = SWITCHABLE_MODES.map((value) => ({
  value,
  label: MODE_INFO[value].label,
}));

export default function ModeSwitch({ slot }: { slot: string }) {
  const [mode, setMode] = useAtom(modeAtom);
  const phone = useMediaQuery('(max-width: 600px)');

  const Control = phone ? Select : SegmentedChoice;

  return (
    <Control
      id="mode-switch"
      slot={slot}
      className={phone ? 'mode-select' : undefined}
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
