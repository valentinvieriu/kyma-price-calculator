// @vitest-environment jsdom
import { LEGAL_DISCLAIMER } from '../components/PageLayout/LegalDisclaimer';
import { createStore } from 'jotai';
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  test,
  vi,
} from 'vite-plus/test';
import { utils, writeFile } from 'xlsx';
import exportToFile, {
  buildExportRows,
  ExportFormat,
  ExportRow,
  toCSV,
} from './exportToFile';
import { costReportAtom } from '../state/costState';
import {
  additionalMachineSetupState,
  baseMachineSetupState,
  createMachineSetup,
} from '../state/nodes/machineSetupState';
import { storageItemsState } from '../state/storage/storageItems';
import { redisInstancesState } from '../state/additionalConfig/redisState';
import { applyConversionRateState } from '../state/additionalConfig/applyConversionRateState';

vi.mock('xlsx', () => ({
  utils: {
    aoa_to_sheet: vi.fn(() => ({})),
    book_new: vi.fn(() => ({})),
    book_append_sheet: vi.fn(),
  },
  writeFile: vi.fn(),
}));

function reportFromStore() {
  const store = createStore();
  // Without load, the estimate is the minimum.
  store.set(baseMachineSetupState, {
    ...store.get(baseMachineSetupState),
    loadPercent: 0,
  });
  store.set(additionalMachineSetupState, [
    { ...createMachineSetup('pool-1', 2), haZones: false },
  ]);
  store.set(storageItemsState, {
    persistent: [{ id: 'v1', gib: 32 }],
    nfs: [],
    snapshot: [
      { id: 's1', gib: 16 },
      { id: 's2', gib: 8 },
    ],
  });
  store.set(redisInstancesState, [
    { id: 'r1', tier: 'Standard1', storageGib: 182 },
  ]);
  store.set(applyConversionRateState, 0.5);
  return store.get(costReportAtom);
}

// Rows are label/value pairs; look one up by its label. Section headers reuse
// some summary labels (e.g. "Storage"), so take the last match.
const valueOf = (rows: ExportRow[], label: string) =>
  rows.findLast((row) => row[0] === label)?.[1];

describe('buildExportRows', () => {
  const rows = buildExportRows(reportFromStore());

  test('starts with the approved service name and identifies the platform', () => {
    expect(rows[0]).toEqual([
      'Kyma runtime service on SAP platform - Cost Estimation',
    ]);
    expect(rows[1]).toEqual(['Platform', 'SAP Business AI Platform']);
  });

  test('rounds the total up to whole CU for the Discovery Center estimator', () => {
    expect(
      valueOf(rows, 'Total (whole CU, for the SAP Discovery Center estimator)'),
    ).toBe(1422);
  });

  test('says where it came from only when told', () => {
    expect(rows.map((row) => row[0])).not.toContain('Estimate link');
    expect(rows.map((row) => row[0])).not.toContain('Exported on');

    const withMeta = buildExportRows(reportFromStore(), {
      link: 'https://example.com/#mode=advanced',
      date: new Date('2026-12-11T23:30:00Z'),
    });
    expect(withMeta.slice(2, 4)).toEqual([
      ['Estimate link', 'https://example.com/#mode=advanced'],
      ['Exported on', '2026-12-11'],
    ]);
  });

  test('writes one block per node pool with its compute cost', () => {
    const labels = rows.map((row) => row[0]);
    expect(labels).toContain('Base Pool');
    expect(rows.filter((row) => row[0] === 'Availability zones')).toEqual([
      ['Availability zones', 'Managed by Kyma'],
      ['Availability zones', '1 zone'],
    ]);
    expect(labels).toContain('Additional Pool 1');

    const poolCosts = rows.filter((row) => row[0] === 'Pool cost');
    // base: 3 × 3 CU × 0.12 × 720; pool 1: 2 × 3 CU × 0.12 × 720
    expect(poolCosts).toEqual([
      ['Pool cost', '777.60 CU'],
      ['Pool cost', '518.40 CU'],
    ]);
  });

  test('lists inputs with units', () => {
    expect(valueOf(rows, 'Machine type')).toBe('General Purpose');
    expect(valueOf(rows, 'Extra node disk')).toBe('0 GiB');
    expect(valueOf(rows, 'Running hours')).toBe('720 h');
    expect(valueOf(rows, 'Cluster volume (included)')).toBe('32 GiB');
    expect(valueOf(rows, 'Persistent volume 1')).toBe('32 GiB');
    expect(valueOf(rows, 'Shared file storage (NFS)s')).toBe('None');
    expect(valueOf(rows, 'Volume snapshot 1')).toBe('16 GiB');
    expect(valueOf(rows, 'Volume snapshot 2')).toBe('8 GiB');
    expect(valueOf(rows, 'Redis cache 1')).toBe('Standard1');
    expect(valueOf(rows, 'Price per CU (EUR)')).toBe(0.5);
  });

  test('summarises costs in CU and currency, rounded to cents', () => {
    // nodes 1296 + storage 3 blocks × 14.4 + Redis 81.9 = 1421.1; each
    // snapshot is a block of its own.
    expect(valueOf(rows, 'Worker node pools')).toBe('1296.00 CU');
    expect(valueOf(rows, 'Storage')).toBe('43.20 CU');
    expect(valueOf(rows, 'Redis cost')).toBe('81.90 CU');
    expect(valueOf(rows, 'Additional services')).toBe('81.90 CU');
    expect(valueOf(rows, 'Total (CU)')).toBe('1421.10 CU');
    expect(valueOf(rows, 'Total (EUR)')).toBe('710.55 EUR');
  });

  test('shows how far autoscaling can take the bill', () => {
    // Build a report where the base pool explicitly autoscales to 20 nodes.
    const store = (() => {
      const s = createStore();
      s.set(baseMachineSetupState, {
        ...s.get(baseMachineSetupState),
        maxAutoscaler: 20,
        loadPercent: 0,
      });
      s.set(additionalMachineSetupState, [
        { ...createMachineSetup('pool-1', 2), haZones: false },
      ]);
      s.set(storageItemsState, {
        persistent: [{ id: 'v1', gib: 32 }],
        nfs: [],
        snapshot: [
          { id: 's1', gib: 16 },
          { id: 's2', gib: 8 },
        ],
      });
      s.set(redisInstancesState, [
        { id: 'r1', tier: 'Standard1', storageGib: 182 },
      ]);
      s.set(applyConversionRateState, 0.5);
      return s;
    })();
    const autoRows = buildExportRows(store.get(costReportAtom));
    // The base pool scales to Kyma's default of 20 nodes, pool 1 is fixed.
    const maxima = autoRows.filter((row) => row[0] === 'Maximum nodes');
    expect(maxima).toEqual([
      ['Maximum nodes', 20],
      ['Maximum nodes', 2],
    ]);
    // 20 × 3 CU × 0.12 × 720
    expect(autoRows.find((row) => row[0] === 'Pool cost at maximum')).toEqual([
      'Pool cost at maximum',
      '5184.00 CU',
    ]);
    const loads = autoRows.filter(([label]) =>
      ['Load profile', 'Time at maximum'].includes(String(label)),
    );
    expect(loads).toEqual([
      ['Load profile', 'Steady'],
      ['Time at maximum', '0 %'],
      ['Load profile', 'Fixed size'],
      ['Time at maximum', '0 %'],
    ]);
    expect(valueOf(autoRows, 'Minimum total (CU)')).toBe('1421.10 CU');
    // + 17 nodes × 0.36 CU/h × 720 h = 4406.4
    expect(valueOf(autoRows, 'Maximum total (CU)')).toBe('5827.50 CU');
    expect(valueOf(autoRows, 'Maximum total (EUR)')).toBe('2913.75 EUR');
  });

  test('ends with the legal disclaimer, after an empty row', () => {
    expect(rows.slice(-2)).toEqual([
      [''],
      ['Legal disclaimer', LEGAL_DISCLAIMER],
    ]);
  });
});

describe('toCSV', () => {
  test('quotes every cell and joins rows with newlines', () => {
    expect(toCSV([['a', 1], ['b']])).toBe('"a","1"\n"b"');
  });

  test('escapes embedded quotes and keeps separators inside cells', () => {
    expect(toCSV([['say "hi"', 'x,y', '1-2']])).toBe(
      '"say ""hi""","x,y","1-2"',
    );
  });
});

describe('exportToFile', () => {
  afterEach(() => {
    vi.clearAllMocks();
    vi.unstubAllGlobals();
  });

  test('the file says which estimate it is and when it was exported', () => {
    exportToFile(reportFromStore(), ExportFormat.XLSX);

    const sheetRows = vi.mocked(utils.aoa_to_sheet).mock
      .calls[0][0] as unknown[][];
    expect(sheetRows.find((row) => row[0] === 'Estimate link')?.[1]).toBe(
      window.location.href,
    );
    expect(sheetRows.find((row) => row[0] === 'Exported on')?.[1]).toMatch(
      /^\d{4}-\d{2}-\d{2}$/,
    );
  });

  test('XLSX writes a workbook named Kyma-Price-Calculations.xlsx', () => {
    exportToFile(reportFromStore(), ExportFormat.XLSX);

    expect(utils.book_append_sheet).toHaveBeenCalledWith(
      expect.anything(),
      expect.anything(),
      'Cost Estimation',
    );
    expect(writeFile).toHaveBeenCalledWith(
      expect.anything(),
      'Kyma-Price-Calculations.xlsx',
    );
  });

  describe('CSV', () => {
    let clicked: HTMLAnchorElement | undefined;

    beforeEach(() => {
      clicked = undefined;
      vi.stubGlobal('URL', {
        createObjectURL: vi.fn(() => 'blob:test'),
        revokeObjectURL: vi.fn(),
      });
      vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(
        function (this: HTMLAnchorElement) {
          clicked = this;
        },
      );
    });

    test('downloads Kyma-Price-Calculations.csv and cleans up', () => {
      exportToFile(reportFromStore(), ExportFormat.CSV);

      expect(clicked?.download).toBe('Kyma-Price-Calculations.csv');
      expect(clicked?.href).toBe('blob:test');
      expect(document.body.contains(clicked!)).toBe(false);
      expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:test');
      expect(writeFile).not.toHaveBeenCalled();
    });
  });
});
