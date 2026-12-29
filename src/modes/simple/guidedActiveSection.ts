import { ANCHORS } from '../../components/anchors';
import { activeTab, type ActiveTabInput } from '../advanced/activeSection';

export const BASE_TABS = [
  { id: ANCHORS.guidedApps, text: 'Applications' },
  { id: ANCHORS.guidedBusy, text: 'Busy Times' },
];

export const PRIORITY_TAB = {
  id: ANCHORS.guidedPriority,
  text: 'What Matters Most?',
};

// Returns the ordered tabs depending on whether the priority section is shown.
export function guidedTabs(hasPriority: boolean) {
  return hasPriority ? [BASE_TABS[0], PRIORITY_TAB, BASE_TABS[1]] : BASE_TABS;
}

export { activeTab, type ActiveTabInput };
