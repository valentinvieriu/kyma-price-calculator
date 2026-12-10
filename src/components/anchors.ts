// Every DOM id other code looks up by name. Keeping them in one place means a
// layout change edits this file instead of hunting string literals; state only
// ever holds semantic values (see BillingEditor in state/uiState.ts).
import type { BillingSetting, BillingSource } from '../state/uiState';

export const ANCHORS = {
  nodePools: 'node-pools-section',
  storage: 'storage-section',
  services: 'services-section',
  assumptions: 'assumptions',
  costSummary: 'cost-summary',
} as const;

// The link that shows a billing setting, which its editor pops up next to.
export const billingOpenerId = (
  setting: BillingSetting,
  source: BillingSource,
) => `${source}-${setting}`;
