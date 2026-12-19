import { atom } from 'jotai';

// These switches illustrate the network only. They never enter a price,
// configuration link, exported quote or provisioning command.
export const NO_NETWORK_PREVIEW = { waf: false, peering: false, zones: false };
export type NetworkPreview = typeof NO_NETWORK_PREVIEW;
export const networkPreviewAtom = atom(NO_NETWORK_PREVIEW);
export const hasNetworkPreviewAtom = atom((get) =>
  Object.values(get(networkPreviewAtom)).some(Boolean),
);
export const estimateViewAtom = atom('pricing');

export const previewNetworkAtom = atom(
  null,
  (_get, set, feature: keyof NetworkPreview, enabled: boolean) => {
    set(networkPreviewAtom, (current) => ({ ...current, [feature]: enabled }));
    set(estimateViewAtom, 'architecture');
  },
);
