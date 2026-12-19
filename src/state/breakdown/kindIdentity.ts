import { categoryShade, BASE_STEP } from './categoryColors';
import { EXTRA_DISK_COLOR, poolStep } from './costLines';

// Icons of the resources the Cluster Total tiles add up: plain glyphs, not
// badges, since resources are not priced kinds.
export const RESOURCE_ICONS = {
  nodes: 'business-suite/multi-container',
  vcpu: 'tnt/system-2',
  ram: 'business-suite/container',
  disk: 'tnt/data-store',
} as const;

// What tells one kind of item from another at a glance: an icon for its
// shape and the colour it already has in the charts, so a card, its Storage
// Total tile and its Cost Flow band visibly belong together.
export interface KindIdentity {
  // A UI5 icon name; other collections are prefixed, e.g. "tnt/data-store",
  // and are registered in index.tsx.
  icon: string;
  color: string;
}

// The storage shades are fixed per kind, as in costLines and storageStats.
const storageShade = (index: number) =>
  categoryShade('storage', poolStep(index, 4));

export const STORAGE_IDENTITY = {
  persistent: { icon: 'database', color: storageShade(0) },
  nfs: { icon: 'folder-full', color: storageShade(1) },
  snapshot: { icon: 'camera', color: storageShade(2) },
  // The same disk the Cluster Total Disk tile counts, so the same icon.
  nodeDisk: { icon: RESOURCE_ICONS.disk, color: EXTRA_DISK_COLOR },
} as const satisfies Record<string, KindIdentity>;

// Stacked machine units: a pool is a group of nodes.
export const POOL_ICON = RESOURCE_ICONS.nodes;

export const REDIS_IDENTITY: KindIdentity = {
  icon: 'cloud',
  color: categoryShade('services', BASE_STEP),
};

export const NETWORK_IDENTITY = {
  waf: { icon: 'shield', color: categoryShade('services', 0) },
  peering: { icon: 'connected', color: categoryShade('services', 1) },
  zones: { icon: 'map-2', color: categoryShade('nodes', 0) },
} as const satisfies Record<string, KindIdentity>;
