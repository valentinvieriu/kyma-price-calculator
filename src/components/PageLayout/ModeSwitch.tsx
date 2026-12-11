import { useAtom } from 'jotai';
import {
  SegmentedButton,
  SegmentedButtonItem,
  Select,
  Option,
} from '@ui5/webcomponents-react';
import { isMode, MODE_INFO, SWITCHABLE_MODES } from '../../modes/modes';
import { modeAtom } from '../../state/modeState';

// Moves between the modes on the same configuration. Modes that are only
// reached through a link, like the explanation, are never listed.
export default function ModeSwitch({ slot }: { slot?: string }) {
  const [mode, setMode] = useAtom(modeAtom);

  return (
    <SegmentedButton
      id="mode-switch"
      slot={slot}
      accessibleName="Calculator mode"
      onSelectionChange={(event) => {
        const selected = event.detail.selectedItems[0]?.dataset.mode;
        if (isMode(selected)) setMode(selected);
      }}
    >
      {SWITCHABLE_MODES.map((option) => (
        <SegmentedButtonItem
          key={option}
          data-mode={option}
          selected={option === mode}
        >
          {MODE_INFO[option].label}
        </SegmentedButtonItem>
      ))}
    </SegmentedButton>
  );
}

// The same switch for phones, where a segmented button does not fit beside
// the logo and Fiori uses a select instead.
export function ModeSelect({ slot }: { slot?: string }) {
  const [mode, setMode] = useAtom(modeAtom);

  return (
    <Select
      id="mode-switch"
      slot={slot}
      accessibleName="Calculator mode"
      // Wide enough for "Advanced".
      style={{ width: '7.25rem' }}
      onChange={(event) => {
        const selected = event.detail.selectedOption?.dataset.mode;
        if (isMode(selected)) setMode(selected);
      }}
    >
      {SWITCHABLE_MODES.map((option) => (
        <Option key={option} data-mode={option} selected={option === mode}>
          {MODE_INFO[option].label}
        </Option>
      ))}
    </Select>
  );
}
