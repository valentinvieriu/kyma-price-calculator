import { atom } from 'jotai';

// UI-only state: nothing here changes a cost.

// Which billing assumption is being edited, and which of the places that show
// it opened the editor. Shared so the summary, mobile bar and notes can all
// open it; the UI layer maps `source` to an element (components/anchors.ts).
export type BillingSetting = 'hours' | 'rate';
export type BillingSource = 'summary' | 'mobile';

export interface BillingEditor {
  setting: BillingSetting;
  source: BillingSource;
}

export const billingEditorState = atom<BillingEditor | null>(null);
billingEditorState.debugLabel = 'billingEditorState';

// How the summary breakdown is rendered inside the sticky card.
export type BreakdownView = 'flow' | 'list';

export const breakdownViewAtom = atom<BreakdownView>('flow');
breakdownViewAtom.debugLabel = 'breakdownViewAtom';
