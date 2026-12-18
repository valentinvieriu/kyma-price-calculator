import { isMode, LEGACY_LINK_MODE, type Mode } from '../modes/modes';

// What a link carries, all of it in the URL hash: static hosting has no
// routes, and the hash is never sent to a server.
//
//   (nothing)                       choose a starting point
//   #mode=simple                    the guided questions
//   #config=…                       the full calculator (links from before modes)
//   #mode=advanced                  the full calculator with the default setup
//   #mode=simple&guide=…&config=…   a guided estimate and the answers behind it
//   #mode=simple&view=result&guide=…   older links open the same live estimate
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
}

export function parseHash(hash: string): UrlState {
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  const mode = params.get('mode');
  const config = params.get('config') || null;
  // Keep the Guided fallback for older nonempty hashes, including #guide=…
  const fallback = config ? LEGACY_LINK_MODE : params.size ? 'simple' : 'home';
  return {
    mode: isMode(mode) ? mode : fallback,
    usage: params.get('usage') || null,
    config,
    guide: params.get('guide') || null,
  };
}

// Preserve configuration-only Advanced links from before modes existed.
export function buildHash({ mode, usage, config, guide }: UrlState): string {
  if (mode === 'home') return '';
  const params = [
    !(mode === LEGACY_LINK_MODE && config) && `mode=${mode}`,
    usage && `usage=${usage}`,
    guide && `guide=${guide}`,
    config && `config=${config}`,
  ].filter(Boolean);
  return params.length > 0 ? `#${params.join('&')}` : '';
}
