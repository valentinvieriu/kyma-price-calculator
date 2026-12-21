import { utils, writeFile } from 'xlsx';
import { CostReport } from '../state/costState';
import config from '../config.json';
import { canScaleOut } from '../state/nodes/machineSetupState';
import { wholeCapacityUnits } from '../utils/format';
import { LEGAL_DISCLAIMER } from '../components/PageLayout/LegalDisclaimer';
import { loadProfileLabel } from '../state/nodes/loadProfiles';
import { FREE_STORAGE_GIB } from '../calculatorFunctions/storageCosts/storageRowView';

export type ExportRow = (string | number)[];

export enum ExportFormat {
  CSV = 'CSV',
  XLSX = 'XLSX',
}

export const EXPORT_FORMATS = [ExportFormat.CSV, ExportFormat.XLSX];

const FILE_NAME = 'Kyma-Price-Calculations';

const cu = (num: number) => `${(Math.round(num * 100) / 100).toFixed(2)} CU`;
const currency = (num: number) =>
  `${(Math.round(num * 100) / 100).toFixed(2)} ${config.CurrencyCode}`;

// Where the file came from: the link reopens the estimate, the date says
// how fresh it is.
export interface ExportMeta {
  link?: string;
  date?: Date;
}

export function buildExportRows(
  report: CostReport,
  meta: ExportMeta = {},
): ExportRow[] {
  const rows: ExportRow[] = [
    ['Kyma runtime service on SAP platform - Cost Estimation'],
    ['Platform', 'SAP Business AI Platform'],
  ];
  if (meta.link) rows.push(['Estimate link', meta.link]);
  if (meta.date) {
    rows.push(['Exported on', meta.date.toISOString().slice(0, 10)]);
  }
  rows.push(['']);

  // Node pools — one block per pool. Volume is billed under Storage, so pool
  // cost is compute only, estimated with the pool's load profile.
  report.pools.forEach(({ machine, computeCosts, scenarios }, index) => {
    const canScale = canScaleOut(machine);
    rows.push(
      [index === 0 ? 'Base Pool' : `Additional Pool ${index}`],
      ['Machine type', machine.machineType.value],
      ['VM size', machine.VMSize.value],
      [
        'Availability zones',
        index === 0
          ? 'Managed by Kyma'
          : machine.haZones === undefined
            ? 'Unspecified'
            : machine.haZones
              ? '3 zones (HA)'
              : '1 zone',
      ],
      ['Minimum nodes', machine.minAutoscaler],
      ['Maximum nodes', machine.maxAutoscaler],
      [
        'Load profile',
        canScale ? loadProfileLabel(machine.loadPercent) : 'Fixed size',
      ],
      ['Time at maximum', canScale ? `${machine.loadPercent} %` : '0 %'],
      ['Extra node disk', `${machine.additionalVolumeGib} GiB`],
      ['Pool cost', cu(computeCosts)],
      ['Pool cost at maximum', cu(scenarios.max.compute)],
      [''],
    );
  });

  // One row per item, numbered as in the configurator; a kind without any
  // says so, so the file still lists every kind.
  const items = (name: string, values: string[]): ExportRow[] =>
    values.length
      ? values.map((value, index) => [`${name} ${index + 1}`, value])
      : [[`${name}s`, 'None']];
  const gib = (sizes: number[]) => sizes.map((size) => `${size} GiB`);

  rows.push(
    ['Storage'],
    ['Cluster volume (included)', `${FREE_STORAGE_GIB} GiB`],
    ...items('Persistent volume', gib(report.storage.persistent)),
    ...items('Shared file storage (NFS)', gib(report.storage.nfs)),
    ...items('Volume snapshot', gib(report.storage.snapshot)),
    [''],
    ['Additional services'],
    ...items(
      'Redis cache',
      report.redis.map(({ tier }) => tier),
    ),
    ['Redis cost', cu(report.additionalCosts)],
    [''],
    ['Pricing'],
    ['Running hours', `${report.timeConsumption} h`],
    [`Price per CU (${config.CurrencyCode})`, report.conversionRate],
    [''],
    ['Summary'],
    ['Worker node pools', cu(report.nodeConfigCosts)],
    ['Storage', cu(report.storageCosts)],
    ['Additional services', cu(report.additionalCosts)],
    ['Total (CU)', cu(report.totalCosts.CU)],
    [
      'Total (whole CU, for the SAP Discovery Center estimator)',
      wholeCapacityUnits(report.totalCosts.CU),
    ],
    [`Total (${config.CurrencyCode})`, currency(report.totalCosts.CC)],
    [''],
    ['Range with autoscaling'],
    ['Minimum total (CU)', cu(report.costRange.min.CU)],
    ['Maximum total (CU)', cu(report.costRange.max.CU)],
    [
      `Minimum total (${config.CurrencyCode})`,
      currency(report.costRange.min.CC),
    ],
    [
      `Maximum total (${config.CurrencyCode})`,
      currency(report.costRange.max.CC),
    ],
    [''],
    ['Legal disclaimer', LEGAL_DISCLAIMER],
  );

  return rows;
}

// Always quote cells so Excel never misinterprets separators or hyphens.
function csvEscape(value: string | number): string {
  return `"${String(value).replace(/"/g, '""')}"`;
}

export function toCSV(rows: ExportRow[]): string {
  return rows.map((row) => row.map(csvEscape).join(',')).join('\n');
}

export default function exportToFile(report: CostReport, format: ExportFormat) {
  const rows = buildExportRows(report, {
    link: window.location.href,
    date: new Date(),
  });

  if (format === ExportFormat.XLSX) {
    exportToXLSX(rows);
  } else {
    exportToCSV(rows);
  }
}

function exportToXLSX(rows: ExportRow[]) {
  const worksheet = utils.aoa_to_sheet(rows);
  worksheet['!cols'] = [{ wch: 26 }, { wch: 24 }];

  const workbook = utils.book_new();
  utils.book_append_sheet(workbook, worksheet, 'Cost Estimation');
  writeFile(workbook, `${FILE_NAME}.xlsx`);
}

function exportToCSV(rows: ExportRow[]) {
  const blob = new Blob([toCSV(rows)], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = url;
  link.download = `${FILE_NAME}.csv`;
  link.style.display = 'none';

  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  URL.revokeObjectURL(url);
}
