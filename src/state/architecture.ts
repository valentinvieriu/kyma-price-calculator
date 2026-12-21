import { atom } from 'jotai';
import config from '../config.json';
import { formatNumber } from '../utils/format';

// Illustrative limits for Advanced. The free services stay local to this view.
export const networkLimits = config.FreeNetworkServices;
export const NO_NETWORK_PREVIEW = {
  waf: { enabled: false, count: 1 },
  peering: { enabled: false, count: 1 },
};
export type NetworkPreview = typeof NO_NETWORK_PREVIEW;
export const networkPreviewAtom = atom(NO_NETWORK_PREVIEW);
// Reset also clears quantities remembered while a service is off.
export const hasNetworkPreviewAtom = atom((get) =>
  Object.values(get(networkPreviewAtom)).some(
    ({ enabled, count }) => enabled || count !== 1,
  ),
);
export const estimateViewAtom = atom('pricing');

export const policyCount = (count: number) =>
  `${formatNumber(count)} ${count === 1 ? 'policy' : 'policies'}`;

export const previewNetworkAtom = atom(
  null,
  (get, set, feature: keyof NetworkPreview, value: boolean | number) => {
    const preview = get(networkPreviewAtom);
    const service = preview[feature];
    // Keep Pricing in view when comparing different quantities.
    if (typeof value === 'boolean') {
      set(networkPreviewAtom, {
        ...preview,
        [feature]: { ...service, enabled: value },
      });
      set(estimateViewAtom, 'architecture');
      return;
    }

    if (
      !service.enabled ||
      !Number.isInteger(value) ||
      value < 1 ||
      value > networkLimits[feature].MaxItems
    )
      return;
    set(networkPreviewAtom, {
      ...preview,
      [feature]: { ...service, count: value },
    });
  },
);
