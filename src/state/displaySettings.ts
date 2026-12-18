import { atom } from 'jotai';
import { atomWithLazy } from 'jotai/utils';
import {
  COST_PRECISIONS,
  type CostPrecision,
  DEFAULT_PRECISION,
} from '../utils/format';

const STORAGE_KEY = 'kpc-cost-precision';

const parsePrecision = (value: string | null) =>
  COST_PRECISIONS.find((choice) => choice === value) ?? DEFAULT_PRECISION;

// Each browser chooses how to read an estimate. Only the estimate travels
// in the URL, so neither Reset nor an incoming link changes this choice.
const preferenceAtom = atomWithLazy(() => {
  try {
    const precision = parsePrecision(window.localStorage.getItem(STORAGE_KEY));
    return { precision, saved: true };
  } catch {
    return { precision: DEFAULT_PRECISION, saved: false };
  }
});

preferenceAtom.onMount = (set) => {
  if (typeof window === 'undefined') return;
  const sync = (event: StorageEvent) => {
    if (event.storageArea && event.storageArea !== window.localStorage) return;
    if (event.key === STORAGE_KEY || event.key === null)
      set({ precision: parsePrecision(event.newValue), saved: true });
  };
  window.addEventListener('storage', sync);
  return () => window.removeEventListener('storage', sync);
};

export const costPrecisionAtom = atom(
  (get) => get(preferenceAtom).precision,
  (_get, set, precision: CostPrecision) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, precision);
    } catch {
      set(preferenceAtom, { precision, saved: false });
      return;
    }
    set(preferenceAtom, { precision, saved: true });
  },
);
costPrecisionAtom.debugLabel = 'costPrecisionAtom';

export const precisionSavedAtom = atom((get) => get(preferenceAtom).saved);
