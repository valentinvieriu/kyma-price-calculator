// Every DOM id other code looks up by name. Keeping them in one place means a
// layout change edits this file instead of hunting string literals.
export const ANCHORS = {
  nodePools: 'node-pools-section',
  storage: 'storage-section',
  services: 'services-section',
  provision: 'provision-section',
  assumptions: 'assumptions',
  costSummary: 'cost-summary',
} as const;
