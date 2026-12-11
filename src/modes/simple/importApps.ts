import {
  BACKING_SERVICES,
  GUIDED_LIMITS,
  GuidedApp,
  MEMORY_OPTIONS_MB,
} from './guidedState';

// Reads what people copy out of Cloud Foundry: a manifest.yml, or the table
// `cf apps` prints (version 6, or 7 and later). No YAML library: a manifest
// only needs three keys, and a paste is never a complete document.

export interface ImportedApp extends GuidedApp {
  // The paste did not say how much memory; 1 GiB is a stand-in.
  memoryGuessed?: boolean;
}

export interface ImportResult {
  apps: ImportedApp[];
  // Ids of the backing services the manifest binds, see BACKING_SERVICES.
  services: string[];
  warnings: string[];
}

// Which backing service a bound instance name stands for. Names are the
// owner's own ("my-postgres-db"), so the keyword is what counts. Anything not
// recognised is one of the other services.
const SERVICE_KEYWORDS: [RegExp, string][] = [
  [/postgres/, 'postgresql'],
  [/hana/, 'hana'],
  [/object-?store|s3/, 'object-store'],
  [/event-?mesh|messaging|kafka|rabbit/, 'messaging'],
];

export function serviceId(name: string): string {
  const lower = name.toLowerCase();
  const found = SERVICE_KEYWORDS.find(([keyword]) => keyword.test(lower));
  return found ? found[1] : 'other';
}

const DEFAULT_MEMORY_MB = 1024;

const UNITS_MB: Record<string, number> = {
  m: 1,
  mb: 1,
  mib: 1,
  g: 1024,
  gb: 1024,
  gib: 1024,
  t: 1024 * 1024,
  tb: 1024 * 1024,
};

// "512M", "1G", "1024MB", "2 GB" in megabytes; null when it is not a size.
// Cloud Foundry's G is binary, so it is the GiB used everywhere here.
export function parseMemoryMb(text: string): number | null {
  const match = /^(\d+(?:\.\d+)?)\s*([a-z]*)$/i.exec(text.trim());
  if (!match) return null;
  const unit = match[2] ? UNITS_MB[match[2].toLowerCase()] : 1;
  return unit === undefined ? null : Number(match[1]) * unit;
}

// The nearest size at or above the value, within what the questions offer.
const snapMemory = (mb: number) =>
  MEMORY_OPTIONS_MB.find((option) => option >= mb) ??
  MEMORY_OPTIONS_MB[MEMORY_OPTIONS_MB.length - 1];

const unquote = (value: string) =>
  value
    .replace(/\s+#.*$/, '')
    .trim()
    .replace(/^(['"])(.*)\1$/, '$2');

interface Draft {
  name?: string;
  instances?: number;
  memoryMb?: number | null;
}

function parseManifest(lines: string[]): {
  apps: ImportedApp[];
  services: string[];
} {
  const start = lines.findIndex((line) => /^\s*applications\s*:/.test(line));
  if (start === -1) return { apps: [], services: [] };

  const drafts: Draft[] = [];
  const bound = new Set<string>();
  let listIndent = -1;
  let keyIndent = -1;
  let current: Draft | null = null;
  // Inside a `services:` list, whose entries are names or `name:` objects.
  let inServices = false;

  const bind = (text: string) => {
    const name = unquote(text.replace(/^name\s*:\s*/, ''));
    if (name) bound.add(serviceId(name));
  };

  const read = (text: string) => {
    const pair = /^([\w-]+)\s*:\s*(.*)$/.exec(text.trim());
    if (!pair || !current) return;
    const [, key, raw] = pair;
    inServices = key === 'services' && raw.trim() === '';
    const value = unquote(raw);
    if (key === 'services') {
      const inline = /^\[(.*)\]$/.exec(value);
      if (inline) inline[1].split(',').forEach((name) => bind(name.trim()));
    }
    if (key === 'name') current.name = value;
    if (key === 'instances') current.instances = Number(value);
    if (key === 'memory') current.memoryMb = parseMemoryMb(value);
  };

  for (const line of lines.slice(start + 1)) {
    if (!line.trim() || line.trim().startsWith('#')) continue;
    const indent = line.length - line.trimStart().length;
    const item = /^\s*-\s+(.*)$/.exec(line);

    if (listIndent === -1) {
      if (!item) {
        // Another top-level key before any application: nothing to read.
        if (indent === 0) break;
        continue;
      }
      listIndent = indent;
    }

    if (item && indent === listIndent) {
      // Keys of this application line up with the first one after the dash.
      keyIndent = line.length - item[1].length;
      current = {};
      inServices = false;
      drafts.push(current);
      read(item[1]);
    } else if (indent <= listIndent) {
      // Another top-level key: the list is over.
      break;
    } else if (item && inServices && indent >= keyIndent) {
      // An entry of the list, which may sit level with its key.
      bind(item[1]);
    } else if (!item && indent === keyIndent) {
      read(line);
    }
  }

  const apps = drafts.flatMap(({ name, instances, memoryMb }, index) => {
    if (name === undefined && instances === undefined && memoryMb === undefined)
      return [];
    return [
      {
        name: name || `App ${index + 1}`,
        instances: instances ?? 1,
        memoryMb: memoryMb === undefined ? DEFAULT_MEMORY_MB : (memoryMb ?? 0),
      },
    ];
  });
  // In the order the questions list them.
  const services = BACKING_SERVICES.map(({ id }) => id).filter((id) =>
    bound.has(id),
  );
  return { apps, services };
}

// `cf apps`, version 6: name, state, "2/2", memory, disk, routes.
function parseTableV6(lines: string[], header: number): ImportedApp[] {
  const columns = lines[header]
    .trim()
    .toLowerCase()
    .split(/\s{2,}/);
  const instancesAt = columns.indexOf('instances');
  const memoryAt = columns.indexOf('memory');
  const apps: ImportedApp[] = [];

  for (const line of lines.slice(header + 1)) {
    if (!line.trim()) break;
    const cells = line.trim().split(/\s+/);
    const count = /^(?:\d+|\?)\/(\d+)$/.exec(cells[instancesAt] ?? '');
    if (!count) continue;
    const memoryMb = parseMemoryMb(cells[memoryAt] ?? '');
    apps.push({
      name: cells[0],
      instances: Number(count[1]),
      memoryMb: memoryMb ?? DEFAULT_MEMORY_MB,
      ...(memoryMb === null && { memoryGuessed: true }),
    });
  }
  return apps;
}

// `cf apps`, version 7 and later: name, state, "web:2/2, worker:1/1", routes.
// Memory is not part of it, so every process gets a stand-in.
function parseTableV7(lines: string[], header: number): ImportedApp[] {
  const columns = lines[header]
    .trim()
    .toLowerCase()
    .split(/\s{2,}/);
  const processesAt = columns.indexOf('processes');
  const apps: ImportedApp[] = [];

  for (const line of lines.slice(header + 1)) {
    if (!line.trim()) break;
    const cells = line.trim().split(/\s{2,}/);
    const processes = cells[processesAt] ?? '';
    for (const process of processes.matchAll(/([\w.-]+):(?:\d+|\?)\/(\d+)/g)) {
      const [, type, desired] = process;
      apps.push({
        name: type === 'web' ? cells[0] : `${cells[0]}-${type}`,
        instances: Number(desired),
        memoryMb: DEFAULT_MEMORY_MB,
        memoryGuessed: true,
      });
    }
  }
  return apps;
}

function parseTable(lines: string[]): ImportedApp[] {
  const header = lines.findIndex((line) => {
    const text = line.trim().toLowerCase();
    return (
      text.startsWith('name') &&
      (text.includes('processes') ||
        (text.includes('instances') && text.includes('memory')))
    );
  });
  if (header === -1) return [];
  return lines[header].toLowerCase().includes('processes')
    ? parseTableV7(lines, header)
    : parseTableV6(lines, header);
}

// Turns the paste into answers for the application list: sizes snapped to
// the ones offered, counts and names within the limits.
export function parseCloudFoundryApps(text: string): ImportResult {
  const lines = text.replaceAll('\t', '  ').split(/\r?\n/);
  const manifest = parseManifest(lines);
  const parsed = manifest.apps.length > 0 ? manifest.apps : parseTable(lines);
  const services = manifest.apps.length > 0 ? manifest.services : [];
  const warnings: string[] = [];

  const usable = parsed.filter(({ instances, memoryMb }) => {
    return Number.isFinite(instances) && instances > 0 && memoryMb > 0;
  });
  if (usable.length < parsed.length) {
    warnings.push(
      'Applications without instances or with an unreadable memory size were skipped.',
    );
  }

  if (usable.length === 0) {
    warnings.push(
      'No applications found. Paste a manifest.yml, or the output of cf apps.',
    );
    return { apps: [], services: [], warnings };
  }

  if (usable.some(({ memoryGuessed }) => memoryGuessed)) {
    warnings.push(
      "cf apps doesn't show memory. Every application is set to 1 GiB; set it for each one.",
    );
  }

  if (usable.length > GUIDED_LIMITS.apps) {
    warnings.push(
      `Only the first ${GUIDED_LIMITS.apps} applications are used.`,
    );
  }

  const apps = usable.slice(0, GUIDED_LIMITS.apps).map((app) => {
    const instances = Math.min(
      GUIDED_LIMITS.instances.max,
      Math.max(GUIDED_LIMITS.instances.min, Math.round(app.instances)),
    );
    if (instances !== app.instances) {
      warnings.push(
        `${app.name} runs ${app.instances} instances; ${GUIDED_LIMITS.instances.max} is the most that can be entered.`,
      );
    }
    return {
      ...app,
      name: app.name.slice(0, GUIDED_LIMITS.nameLength),
      instances,
      memoryMb: snapMemory(app.memoryMb),
    };
  });

  return { apps, services, warnings };
}
