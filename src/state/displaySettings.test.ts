// @vitest-environment jsdom
import { createStore } from 'jotai';
import { afterEach, expect, test, vi } from 'vite-plus/test';
import { applyConversionRateState } from './additionalConfig/applyConversionRateState';
import { costRangeViewAtom } from './breakdown/scenarioOptions';
import { configSnapshotAtom } from './configSnapshot';
import { costRangeAtom, costReportAtom, totalCostsAtom } from './costState';
import { costPrecisionAtom, precisionSavedAtom } from './displaySettings';

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

test('changing precision only updates the displayed amounts', () => {
  const store = createStore();
  store.set(applyConversionRateState, 0.8);
  const raw = store.get(totalCostsAtom);
  const range = store.get(costRangeAtom);
  const snapshot = store.get(configSnapshotAtom);
  const report = store.get(costReportAtom);
  const initial = store.get(costRangeViewAtom);
  expect(raw.CC).toBeCloseTo(622.08, 8);
  expect(initial.options[1].value).toBe('622 EUR');
  for (const [precision, price] of [
    ['5', '620 EUR'],
    ['10', '620 EUR'],
    ['full', '622,08 EUR'],
  ] as const) {
    store.set(costPrecisionAtom, precision);
    const view = store.get(costRangeViewAtom);
    expect(view.options[1].value).toBe(price);
    expect(view.markerPosition).toBe(initial.markerPosition);
    expect(store.get(totalCostsAtom)).toBe(raw);
    expect(store.get(costRangeAtom)).toBe(range);
    expect(store.get(configSnapshotAtom)).toBe(snapshot);
    expect(store.get(costReportAtom)).toBe(report);
    expect(createStore().get(costPrecisionAtom)).toBe(precision);
  }
});

test('invalid preferences fall back and other tabs can update the display', () => {
  localStorage.setItem('kpc-cost-precision', 'bad');
  const store = createStore();
  const stop = store.sub(costPrecisionAtom, () => {});
  expect(store.get(costPrecisionAtom)).toBe('1');
  window.dispatchEvent(
    new StorageEvent('storage', { key: 'kpc-cost-precision', newValue: '10' }),
  );
  expect(store.get(costPrecisionAtom)).toBe('10');
  window.dispatchEvent(
    new StorageEvent('storage', { storageArea: sessionStorage, key: null }),
  );
  expect(store.get(costPrecisionAtom)).toBe('10');
  window.dispatchEvent(
    new StorageEvent('storage', { key: 'kpc-cost-precision', newValue: null }),
  );
  expect(store.get(costPrecisionAtom)).toBe('1');
  stop();
});

test('blocked storage still allows a preference for this tab', () => {
  vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
    throw new DOMException('Storage blocked', 'SecurityError');
  });
  const store = createStore();
  expect(store.get(costPrecisionAtom)).toBe('1');
  store.set(costPrecisionAtom, 'full');
  expect(store.get(precisionSavedAtom)).toBe(false);
  expect(store.get(costPrecisionAtom)).toBe('full');
});
