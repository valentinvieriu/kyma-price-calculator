// Home has no hash. Only the calculator views have a public mode parameter.
const LINK_MODES = [
  'simple',
  'advanced',
  'explain',
  'explain-examples',
] as const;

type LinkMode = (typeof LINK_MODES)[number];
export type Mode = 'home' | LinkMode;
export const isMode = (value: unknown): value is LinkMode =>
  LINK_MODES.includes(value as LinkMode);

// Where a link with a configuration but no mode opens. Links shared before
// modes existed look like that, so they must keep opening the full calculator.
export const LEGACY_LINK_MODE: LinkMode = 'advanced';
