// @vitest-environment jsdom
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
import { costReportAtom } from '../../state/costState';
import {
  additionalMachineSetupState,
  baseMachineSetupState,
  createMachineSetup,
} from '../../state/nodes/machineSetupState';
import { GiBQuantityState } from '../../state/storage/GiBQuantityState';
import { redisState } from '../../state/additionalConfig/redisState';
import { applyConversionRateState } from '../../state/additionalConfig/applyConversionRateState';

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
  store.set(additionalMachineSetupState, [createMachineSetup('pool-1', 2)]);
  store.set(GiBQuantityState, 64);
  store.set(redisState, { tier: 'Standard1', storageGib: 182 });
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

  test('writes one block per node pool with its compute cost', () => {
    const labels = rows.map((row) => row[0]);
    expect(labels).toContain('Base Pool');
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
    expect(valueOf(rows, 'Persistent volumes')).toBe('64 GiB');
    expect(valueOf(rows, 'Redis tier')).toBe('Standard1');
    expect(valueOf(rows, 'Conversion rate')).toBe(0.5);
  });

  test('summarises costs in CU and currency, rounded to cents', () => {
    // nodes 1296 + storage 14.4 + Redis 81.9 = 1392.3
    expect(valueOf(rows, 'Worker node pools')).toBe('1296.00 CU');
    expect(valueOf(rows, 'Storage')).toBe('14.40 CU');
    expect(valueOf(rows, 'Redis cost')).toBe('81.90 CU');
    expect(valueOf(rows, 'Additional services')).toBe('81.90 CU');
    expect(valueOf(rows, 'Total (CU)')).toBe('1392.30 CU');
    expect(valueOf(rows, 'Total (€)')).toBe('696.15 €');
  });

  test('shows how far autoscaling can take the bill', () => {
    // The base pool scales to Kyma's default of 20 nodes, pool 1 is fixed.
    const maxima = rows.filter((row) => row[0] === 'Maximum nodes');
    expect(maxima).toEqual([
      ['Maximum nodes', 20],
      ['Maximum nodes', 2],
    ]);
    // 20 × 3 CU × 0.12 × 720
    expect(rows.find((row) => row[0] === 'Pool cost at maximum')).toEqual([
      'Pool cost at maximum',
      '5184.00 CU',
    ]);
    const loads = rows.filter(([label]) =>
      ['Load profile', 'Time at maximum'].includes(String(label)),
    );
    expect(loads).toEqual([
      ['Load profile', 'Steady'],
      ['Time at maximum', '0 %'],
      ['Load profile', 'Steady'],
      ['Time at maximum', '0 %'],
    ]);
    expect(valueOf(rows, 'Minimum total (CU)')).toBe('1392.30 CU');
    // + 17 nodes × 0.36 CU/h × 720 h = 4406.4
    expect(valueOf(rows, 'Maximum total (CU)')).toBe('5798.70 CU');
    expect(valueOf(rows, 'Maximum total (€)')).toBe('2899.35 €');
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
