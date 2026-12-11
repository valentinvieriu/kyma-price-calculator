import { useAtom } from 'jotai';
import {
  SegmentedButton,
  SegmentedButtonItem,
  ToolbarSelect,
  ToolbarSelectOption,
} from '@ui5/webcomponents-react';
import { isMode, MODE_INFO, SWITCHABLE_MODES } from '../../modes/modes';
import { modeAtom } from '../../state/modeState';

// Moves between the modes on the same configuration. Modes that are only
// reached through a link, like the explanation, are never listed.
export default function ModeSwitch() {
  const [mode, setMode] = useAtom(modeAtom);

  return (
    <SegmentedButton
      id="mode-switch"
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

// The same switch for phones, where a segmented button does not fit next to
// the title and Fiori uses a select instead. It lives directly in the title's
// toolbar, so it is a toolbar item rather than a wrapped control.
export function ModeSelect() {
  const [mode, setMode] = useAtom(modeAtom);

  return (
    <ToolbarSelect
      accessibleName="Calculator mode"
      overflowPriority="NeverOverflow"
      // Wide enough for "Advanced"; narrow enough to leave the heading room
      // beside it on a 390px phone.
      width="7.25rem"
      value={mode}
      onChange={(event) => {
        const selected = event.detail.selectedOption?.value;
        if (isMode(selected)) setMode(selected);
      }}
    >
      {SWITCHABLE_MODES.map((option) => (
        <ToolbarSelectOption
          key={option}
          value={option}
          selected={option === mode}
        >
          {MODE_INFO[option].label}
        </ToolbarSelectOption>
      ))}
    </ToolbarSelect>
  );
}
