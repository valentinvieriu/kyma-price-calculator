import { DEFAULT_APP_CPU, type GuidedAnswers } from './guidedState';
import { parseCloudFoundryApps } from './importApps';
import { MIGRATION_SAMPLES } from './migrationSamples';

const scenario = (id: string) =>
  MIGRATION_SAMPLES.find((sample) => sample.id === id)!;

export const IMPORT_PROMPTS = [
  { label: 'Cloud Foundry', text: scenario('leave-requests').manifest.trim() },
  {
    label: 'Description',
    text: 'We process invoices in batches every weekday. A web API accepts documents, a worker extracts line items, and we send results to our ERP. Allow 48 GiB for the inbox and 16 GiB for exports. Traffic triples during the morning run.',
  },
  {
    label: 'Repository URL',
    text: 'https://example.com/retail/online-store.git',
  },
];

export const DICTATION_EXAMPLE =
  'We have sensors all over the factory sending readings around the clock. We filter them, look for anomalies and keep 256 GiB of events locally before archiving them. We also need an API for our dashboard.';

export type ApplicationImport = Pick<GuidedAnswers, 'apps' | 'services'> &
  Partial<Pick<GuidedAnswers, 'peakFactor' | 'loadPercent'>>;

export interface ImportPreview {
  changes: ApplicationImport;
  title: string;
  warnings: string[];
}

// No prompt or URL leaves the page. A real manifest or cf apps table must
// keep its own applications, even when it mentions one of the sample topics.
export function suggestApplications(text: string): ImportPreview | null {
  const input = text.trim();
  if (!input) return null;
  let match = MIGRATION_SAMPLES.find(
    ({ manifest }) => manifest.trim() === input,
  );
  if (!match) {
    const { apps, services, warnings } = parseCloudFoundryApps(input);
    if (
      apps.length ||
      /^\s*(applications\s*:|name\s+requested state)/im.test(input)
    ) {
      return {
        title: 'Cloud Foundry',
        changes: {
          apps: apps.map(({ name, instances, memoryMb }) => ({
            name,
            instances,
            vcpus: DEFAULT_APP_CPU,
            memoryMb,
          })),
          services,
        },
        warnings,
      };
    }
    const id = /sensor|telemetry|factory|anomal/i.test(input)
      ? 'factory-telemetry'
      : /leave|vacation|employee/i.test(input)
        ? 'leave-requests'
        : /store|shop|checkout|catalog|retail|^https?:\/\//i.test(input)
          ? 'online-store'
          : 'invoice-processing';
    match = scenario(id);
  }

  const { apps, services, peakFactor, loadPercent } = match.answers;
  return {
    title: match.title,
    changes: { apps, services, peakFactor, loadPercent },
    warnings: [],
  };
}
