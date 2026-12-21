import { createStore } from 'jotai';
import {
  ConfigSnapshot,
  configSnapshotAtom,
  readConfigLink,
} from '../../../state/configSnapshot';
import { costRangeAtom, totalCostsAtom } from '../../../state/costState';
import type { CostRange } from '../../../state/costState';
import { buildHash } from '../../../state/urlState';
import { encodeJson } from '../../../utils/base64url';
import { encodeAnswers } from '../../simple/guidedState';
import type { MigrationSample } from '../../simple/migrationSamples';
import { billPools, billRange } from '../billRange';
import { usageToStatement } from '../statement';
import { parseUsage, UsageStatementV1 } from '../usageStatement';
import { ExplainExample } from './examples';

// The two payloads of an Explain link as text, the way the link builder
// edits them. Empty text leaves the payload out.
export interface PayloadTexts {
  usage: string;
  config: string;
}

export const toText = (value: unknown) => JSON.stringify(value, null, 2);

export function exampleTexts(example: ExplainExample): PayloadTexts {
  const usage = 'usage' in example ? example.usage : undefined;
  const config = 'config' in example ? example.config : undefined;
  return {
    usage:
      ('usageText' in example ? example.usageText : undefined) ??
      (usage === undefined ? '' : toText(usage)),
    config:
      ('configText' in example ? example.configText : undefined) ??
      ('sends' in example && example.sends !== undefined
        ? toText(example.sends)
        : config === undefined
          ? ''
          : toText(config)),
  };
}

// URL-safe Base64 of text that is not JSON, encoded like encodeJson does.
function encodeRawText(text: string): string {
  const bytes = new TextEncoder().encode(text);
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

// JSON goes into the link compact, as a sender would encode it. Anything
// else is encoded as it is, so a broken payload reaches the page broken.
export function encodePayload(text: string): string | null {
  if (text.trim() === '') return null;
  try {
    return encodeJson(JSON.parse(text));
  } catch {
    return encodeRawText(text);
  }
}

export function explainHash({ usage, config }: PayloadTexts): string {
  return buildHash({
    mode: 'explain',
    usage: encodePayload(usage),
    config: encodePayload(config),
    guide: null,
  });
}

export type Scenario = ExplainExample | MigrationSample;

export function exampleHash(example: Scenario) {
  if (example.group === 'migration')
    return buildHash({
      mode: 'simple',
      guide: encodeAnswers(example.answers),
      config: null,
      usage: null,
    });
  return example.group === 'edit'
    ? buildHash({
        mode: 'advanced',
        usage: null,
        config: encodePayload(exampleTexts(example).config),
        guide: null,
      })
    : explainHash(exampleTexts(example));
}

// The address of this app with another hash.
export function appUrl(hash: string): string {
  const { origin, pathname, search } = window.location;
  return `${origin}${pathname}${search}${hash}`;
}

export type UsageCheck =
  | { ok: true; statement: UsageStatementV1; totalCU: number }
  | { ok: false; problem: 'invalid' | 'unsupported'; details: string[] };

// The statement as Explain reads it: the same parser, the same reasons.
export function checkUsage(text: string): UsageCheck | null {
  const encoded = encodePayload(text);
  if (encoded === null) return null;
  const parsed = parseUsage(encoded);
  if (!parsed.ok) return parsed;
  return {
    ok: true,
    statement: parsed.statement,
    totalCU: usageToStatement(parsed.statement).totalCU,
  };
}

export type ConfigCheck =
  | {
      ok: true;
      // The configuration as the page uses it, after it keeps every value in
      // range, and what that changed.
      snapshot: ConfigSnapshot;
      adjusted: string[];
      totalCU: number;
      range: CostRange;
    }
  | { ok: false; details: string[] };

// Where two JSON values differ, as "path: sent → used".
function differences(sent: unknown, used: unknown, path = ''): string[] {
  if (
    sent &&
    used &&
    typeof sent === 'object' &&
    typeof used === 'object' &&
    Array.isArray(sent) === Array.isArray(used)
  ) {
    const keys = new Set([...Object.keys(sent), ...Object.keys(used)]);
    return [...keys].flatMap((key) =>
      differences(
        (sent as Record<string, unknown>)[key],
        (used as Record<string, unknown>)[key],
        Array.isArray(sent) ? `${path}[${key}]` : path ? `${path}.${key}` : key,
      ),
    );
  }
  return JSON.stringify(sent) === JSON.stringify(used)
    ? []
    : [
        `${path}: ${JSON.stringify(sent) ?? 'missing'} → ${JSON.stringify(used) ?? 'missing'}`,
      ];
}

// The configuration as Explain reads it: decoded, then set on the calculator,
// which keeps every value in range. Priced in a store of its own, so nothing
// here touches the page's state.
export function checkConfig(text: string): ConfigCheck | null {
  const encoded = encodePayload(text);
  if (encoded === null) return null;
  const link = readConfigLink(encoded);
  if (!link.snapshot) return { ok: false, details: [link.error] };
  const store = createStore();
  try {
    store.set(configSnapshotAtom, link.snapshot);
  } catch (error) {
    // Decodes, but the calculator cannot take it: the page would fail too.
    return {
      ok: false,
      details: [
        `Reading this configuration fails (${String(error)}); the page would not open.`,
      ],
    };
  }
  const snapshot = store.get(configSnapshotAtom);
  return {
    ok: true,
    snapshot,
    adjusted: differences(link.snapshot, snapshot),
    totalCU: store.get(totalCostsAtom).CU,
    range: store.get(costRangeAtom),
  };
}

// Where a bill falls against the configuration of its cluster: the one
// calculation the Explain page uses, for the bill's period.
export const billRangeOf = (
  usage: UsageStatementV1,
  snapshot: ConfigSnapshot,
) => billRange(usageToStatement(usage), billPools(snapshot));
