// The calculator is one model with three ways to look at it. A mode decides
// which view renders; the configuration, the prices and the URL are shared.
//
// simple    Guided questions that produce a configuration.
// advanced  Every option, for experimenting.
// explain   Read-only: where the cost of one configuration, or a bill, comes
//           from. Only reached through a link from another service, such as
//           billing; nothing in the app leads to it.
// explain-examples
//           Ready-made Explain links and a builder for them, for whoever
//           makes or tests such links. Only reached by typing its address;
//           it lives in the explain folder, as a tool of that mode.
export const MODES = [
  'simple',
  'advanced',
  'explain',
  'explain-examples',
] as const;

export type Mode = (typeof MODES)[number];

// Where the bare address opens: people arriving without a link start with the
// questions, not with every option.
export const LANDING_MODE: Mode = 'simple';

// Where a link with a configuration but no mode opens. Links shared before
// modes existed look like that, so they must keep opening the full calculator.
export const LEGACY_LINK_MODE: Mode = 'advanced';

interface ModeInfo {
  // Shown in the mode switch.
  label: string;
  // Listed in the mode switch. Other modes are only reached through a link.
  switchable: boolean;
}

export const MODE_INFO: Record<Mode, ModeInfo> = {
  simple: { label: 'Guided', switchable: true },
  advanced: { label: 'Advanced', switchable: true },
  explain: { label: 'Explanation', switchable: false },
  'explain-examples': { label: 'Explain Examples', switchable: false },
};

export const SWITCHABLE_MODES = MODES.filter(
  (mode) => MODE_INFO[mode].switchable,
);

export const isMode = (value: unknown): value is Mode =>
  MODES.includes(value as Mode);
