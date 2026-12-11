import config from '../../config.json';
import { decodeJson } from '../../utils/base64url';

// What a billing service sends to have a bill explained: the quantities it
// metered over a period, not a configuration. Contract in docs/explain-links.md.
export interface UsageStatementV1 {
  v: 1;
  // Labels for the header, never used in arithmetic.
  runtime?: {
    name?: string;
    id?: string;
    subaccount?: string;
    region?: string;
  };
  // ISO dates (YYYY-MM-DD), the end day included.
  period: { start: string; end: string };
  // CU price actually applied; the default conversion rate when absent.
  rate?: number;
  // Metered node-hours per machine; `pool` is a label.
  nodes: {
    machineType: string;
    vmSize: string;
    hours: number;
    pool?: string;
  }[];
  // Billable blocks of 32 GiB times hours, free blocks already deducted.
  storage?: {
    standard?: number;
    nfs?: number;
    snapshot?: number;
    nodeDisk?: number;
  };
  redis?: { tier: string; hours: number }[];
  // The total the billing service charged, to compare with the sum here.
  chargedCU?: number;
}

export const MAX_USAGE_RATE = 10;

export type UsageParseResult =
  | { ok: true; statement: UsageStatementV1 }
  | { ok: false; problem: 'invalid' | 'unsupported'; details: string[] };

const STORAGE_KINDS = ['standard', 'nfs', 'snapshot', 'nodeDisk'] as const;
const RUNTIME_LABELS = ['name', 'id', 'subaccount', 'region'] as const;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value);

const isQuantity = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0;

const DAY_MS = 24 * 60 * 60 * 1000;

// Milliseconds at midnight UTC, or null for anything but a real calendar date.
export function parseIsoDate(value: unknown): number | null {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return null;
  }
  const time = Date.parse(`${value}T00:00:00Z`);
  return Number.isNaN(time) ||
    new Date(time).toISOString().slice(0, 10) !== value
    ? null
    : time;
}

// Days of a period, both ends included.
export const periodDays = ({ start, end }: UsageStatementV1['period']) =>
  Math.round(((parseIsoDate(end) ?? 0) - (parseIsoDate(start) ?? 0)) / DAY_MS) +
  1;

// A corrected value on a bill is a wrong bill, so anything that does not
// check out is refused with the reason, and nothing is clamped or snapped.
export function parseUsage(encoded: string): UsageParseResult {
  const raw = decodeJson(encoded);
  if (!raw) {
    return {
      ok: false,
      problem: 'invalid',
      details: ['The usage statement is not base64url-encoded JSON.'],
    };
  }
  if (raw.v !== 1) {
    const found = typeof raw.v === 'number' ? ` ${raw.v}` : '';
    return {
      ok: false,
      problem: typeof raw.v === 'number' ? 'unsupported' : 'invalid',
      details: [
        typeof raw.v === 'number'
          ? `Statement version${found} is not supported; this page reads version 1.`
          : 'The statement does not say which version it is ("v": 1).',
      ],
    };
  }

  const problems: string[] = [];
  const statement: UsageStatementV1 = {
    v: 1,
    period: { start: '', end: '' },
    nodes: [],
  };

  if (raw.runtime !== undefined) {
    if (!isRecord(raw.runtime)) {
      problems.push('"runtime" must be an object.');
    } else {
      const runtime: NonNullable<UsageStatementV1['runtime']> = {};
      for (const key of RUNTIME_LABELS) {
        const label = raw.runtime[key];
        if (label === undefined) continue;
        if (typeof label === 'string') runtime[key] = label;
        else problems.push(`runtime.${key} must be text.`);
      }
      statement.runtime = runtime;
    }
  }

  const period = raw.period;
  const start = isRecord(period) ? parseIsoDate(period.start) : null;
  const end = isRecord(period) ? parseIsoDate(period.end) : null;
  if (!isRecord(period) || start === null || end === null) {
    problems.push(
      'The period needs a start and an end as dates like 2026-10-31.',
    );
  } else if (end < start) {
    problems.push('The period ends before it starts.');
  } else {
    statement.period = {
      start: period.start as string,
      end: period.end as string,
    };
  }

  if (raw.rate !== undefined) {
    if (
      typeof raw.rate !== 'number' ||
      !Number.isFinite(raw.rate) ||
      raw.rate <= 0 ||
      raw.rate > MAX_USAGE_RATE
    ) {
      problems.push(
        `The rate must be more than 0 and at most ${MAX_USAGE_RATE} per CU.`,
      );
    } else {
      statement.rate = raw.rate;
    }
  }

  if (!Array.isArray(raw.nodes)) {
    problems.push('"nodes" must be a list.');
  } else {
    raw.nodes.forEach((entry: unknown, index) => {
      const at = `nodes[${index}]`;
      if (!isRecord(entry)) {
        problems.push(`${at} must be an object.`);
        return;
      }
      const type = config.nodeConfig.MachineTypes.find(
        ({ value }) => value === entry.machineType,
      );
      const size = type?.VMSizeOptions.find(
        ({ value }) => value === entry.vmSize,
      );
      if (!type) {
        problems.push(`Unknown machine type "${String(entry.machineType)}".`);
      } else if (!size) {
        problems.push(
          `Unknown VM size "${String(entry.vmSize)}" for ${type.value}.`,
        );
      }
      if (!isQuantity(entry.hours)) {
        problems.push(`${at}.hours must be a number of hours, 0 or more.`);
      }
      if (entry.pool !== undefined && typeof entry.pool !== 'string') {
        problems.push(`${at}.pool must be text.`);
      }
      if (type && size && isQuantity(entry.hours)) {
        statement.nodes.push({
          machineType: type.value,
          vmSize: size.value,
          hours: entry.hours,
          ...(typeof entry.pool === 'string' && { pool: entry.pool }),
        });
      }
    });
  }

  if (raw.storage !== undefined) {
    if (!isRecord(raw.storage)) {
      problems.push('"storage" must be an object.');
    } else {
      const storage: NonNullable<UsageStatementV1['storage']> = {};
      for (const kind of STORAGE_KINDS) {
        const value = raw.storage[kind];
        if (value === undefined) continue;
        if (isQuantity(value)) storage[kind] = value;
        else
          problems.push(
            `storage.${kind} must be a number of block-hours, 0 or more.`,
          );
      }
      statement.storage = storage;
    }
  }

  if (raw.redis !== undefined) {
    if (!Array.isArray(raw.redis)) {
      problems.push('"redis" must be a list.');
    } else {
      const redis: NonNullable<UsageStatementV1['redis']> = [];
      raw.redis.forEach((entry: unknown, index) => {
        const at = `redis[${index}]`;
        if (!isRecord(entry)) {
          problems.push(`${at} must be an object.`);
          return;
        }
        const tier = config.RedisCosts.Tiers.find(
          ({ key }) => key === entry.tier,
        );
        if (!tier) problems.push(`Unknown Redis tier "${String(entry.tier)}".`);
        if (!isQuantity(entry.hours)) {
          problems.push(`${at}.hours must be a number of hours, 0 or more.`);
        }
        if (tier && isQuantity(entry.hours)) {
          redis.push({ tier: tier.key, hours: entry.hours });
        }
      });
      statement.redis = redis;
    }
  }

  if (raw.chargedCU !== undefined) {
    if (isQuantity(raw.chargedCU)) statement.chargedCU = raw.chargedCU;
    else problems.push('chargedCU must be a number, 0 or more.');
  }

  return problems.length > 0
    ? { ok: false, problem: 'invalid', details: problems }
    : { ok: true, statement };
}
