import leaveRequests from '../../../docs/samples/leave-requests.yml?raw';
import invoiceProcessing from '../../../docs/samples/invoice-processing.yml?raw';
import onlineStore from '../../../docs/samples/online-store.yml?raw';
import factoryTelemetry from '../../../docs/samples/factory-telemetry.yml?raw';
import { loadProfileLabel } from '../../state/nodes/loadProfiles';
import { formatNumber, plural } from '../../utils/format';
import {
  type GuidedAnswers,
  PEAK_OPTIONS,
  workloadDemand,
  guidedVolumes,
  startingAnswers,
  totalMemoryGib,
} from './guidedState';
import { parseCloudFoundryApps } from './importApps';

interface Migration {
  id: string;
  title: string;
  exercises: string;
  manifest: string;
  loadPercent: number;
  peakFactor: number;
  cpu: Record<string, number>;
  volumes?: Record<string, number>;
}

// The manifest describes today's processes. Only the migration plan knows
// the target persistent volumes and peak demand.
function sample({
  manifest,
  cpu,
  volumes,
  peakFactor,
  loadPercent,
  ...details
}: Migration) {
  const { apps, services } = parseCloudFoundryApps(manifest);
  const answers: GuidedAnswers = {
    ...startingAnswers(),
    apps: apps.map((app) => {
      const volumeGib = volumes?.[app.name];
      return { ...app, vcpus: cpu[app.name], ...(volumeGib && { volumeGib }) };
    }),
    services,
    loadPercent,
    peakFactor,
  };
  return { ...details, group: 'migration' as const, manifest, answers };
}

export const MIGRATION_SAMPLES = [
  sample({
    id: 'leave-requests',
    title: 'Employee Leave Requests',
    exercises:
      'Move a Fiori portal, a CAP service and an approval worker. Employee records stay in SAP HANA Cloud.',
    manifest: leaveRequests,
    cpu: {
      'leave-approuter': 0.125,
      'leave-srv': 0.5,
      'approval-worker': 0.25,
    },
    loadPercent: 30,
    peakFactor: 2,
  }),
  sample({
    id: 'invoice-processing',
    title: 'Invoice Processing',
    exercises:
      'Process weekday batches of invoices. The inbox and ERP export each need space to stage files.',
    manifest: invoiceProcessing,
    cpu: {
      'invoice-api': 0.5,
      'document-inbox': 0.25,
      'extraction-worker': 1,
      'erp-export': 0.25,
    },
    volumes: { 'document-inbox': 48, 'erp-export': 16 },
    loadPercent: 12,
    peakFactor: 3,
  }),
  sample({
    id: 'online-store',
    title: 'Online Store',
    exercises:
      'Scale the storefront, catalog and checkout for busy shopping days. Keep a local search index.',
    manifest: onlineStore,
    cpu: {
      storefront: 0.25,
      'catalog-api': 0.5,
      'checkout-api': 0.5,
      'inventory-sync': 0.25,
      'order-worker': 0.5,
      'search-indexer': 1,
    },
    volumes: { 'search-indexer': 96 },
    loadPercent: 60,
    peakFactor: 1.5,
  }),
  sample({
    id: 'factory-telemetry',
    title: 'Factory Telemetry',
    exercises:
      'Filter sensor readings and detect anomalies around the clock. Buffer events before archiving them in Object Store.',
    manifest: factoryTelemetry,
    cpu: {
      'device-ingest': 0.5,
      'event-filter': 1,
      'anomaly-detector': 2,
      'metrics-api': 0.5,
      'archive-spool': 0.5,
    },
    volumes: { 'archive-spool': 256 },
    loadPercent: 0,
    peakFactor: 1,
  }),
];

export type MigrationSample = (typeof MIGRATION_SAMPLES)[number];

export function sampleSummary(answers: GuidedAnswers) {
  const volumes = guidedVolumes(answers);
  const load = loadProfileLabel(answers.loadPercent);
  const peak = PEAK_OPTIONS.find(({ factor }) => factor === answers.peakFactor);
  const storage = volumes.reduce((sum, size) => sum + size, 0);
  return [
    plural(answers.apps.length, 'application'),
    `${formatNumber(workloadDemand(answers).vcpus)} vCPU`,
    `${formatNumber(totalMemoryGib(answers))} GiB memory`,
    storage ? `${formatNumber(storage)} GiB storage` : 'No local storage',
    peak ? `${load} (${peak.summary})` : load,
  ].join(' · ');
}
