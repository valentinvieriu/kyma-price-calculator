import { isMode, LANDING_MODE, LEGACY_LINK_MODE, Mode } from '../modes/modes';

// What a link carries, all of it in the URL hash: static hosting has no
// routes, and the hash is never sent to a server.
//
//   (nothing)                       the guided questions
//   #config=…                       the full calculator (links from before modes)
//   #mode=advanced                  the full calculator with the default setup
//   #mode=simple&guide=…&config=…   a guided estimate and the answers behind it
//   #mode=simple&view=result&guide=…   the same, on the page that follows the answers
//   #mode=explain&config=…          the read-only explanation of a configuration
//   #mode=explain&usage=…           the read-only explanation of a bill
//   #mode=explain-examples          example Explain links and a builder (not linked)
export interface UrlState {
  mode: Mode;
  // Encoded usage statement, see usageStatement.ts.
  usage: string | null;
  // Encoded ConfigSnapshot, see configSnapshot.ts.
  config: string | null;
  // Encoded answers of the guided mode, see guidedState.ts.
  guide: string | null;
  // Only the guided mode has views: its answers page. Optional in links.
  view: 'result' | null;
}

export function parseHash(hash: string): UrlState {
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  const mode = params.get('mode');
  const config = params.get('config') || null;
  return {
    mode: isMode(mode) ? mode : config ? LEGACY_LINK_MODE : LANDING_MODE,
    usage: params.get('usage') || null,
    config,
    guide: params.get('guide') || null,
    view: params.get('view') === 'result' ? 'result' : null,
  };
}

// The mode is left out only for the old kind of link, a full calculator with
// a configuration, so those stay as they were before modes existed. Without
// a mode the link would open the guided questions.
export function buildHash({
  mode,
  usage,
  config,
  guide,
  view,
}: UrlState): string {
  const params = [
    !(mode === LEGACY_LINK_MODE && config) && `mode=${mode}`,
    view && `view=${view}`,
    usage && `usage=${usage}`,
    guide && `guide=${guide}`,
    config && `config=${config}`,
  ].filter(Boolean);
  return params.length > 0 ? `#${params.join('&')}` : '';
}
