import { ANCHORS } from '../../components/anchors';

export const TABS = [
  { id: ANCHORS.appDescription, text: 'Application Description' },
  { id: ANCHORS.nodePools, text: 'Worker Node Pools' },
  { id: ANCHORS.storage, text: 'Storage' },
  { id: ANCHORS.services, text: 'Additional Services' },
  { id: ANCHORS.provision, text: 'Provisioning' },
];

// Where a section is on screen; null when it is not rendered.
export interface SectionBox {
  tab: string;
  top: number;
  bottom: number;
}

export interface ActiveTabInput {
  // In the order of the page.
  boxes: (SectionBox | null)[];
  // The section whose top has passed this line is the one being read.
  line: number;
  // The page is scrolled to its very end.
  atEnd: boolean;
  // The part of the scroller not covered by the sticky tab strip.
  visibleTop: number;
  visibleBottom: number;
  // The tab of the first section, before any has reached the line.
  firstTab: string;
}

// The section whose top has passed just below the sticky tab strip; the
// first one before any has. At the very end the last sections can never reach
// the line, so the tab with most of the visible page wins instead.
export function activeTab({
  boxes,
  line,
  atEnd,
  visibleTop,
  visibleBottom,
  firstTab,
}: ActiveTabInput): string {
  let current = firstTab;
  for (const box of boxes) {
    if (box && box.top <= line) current = box.tab;
  }
  if (!atEnd) return current;

  let best = 0;
  for (const box of boxes) {
    if (!box) continue;
    const visible =
      Math.min(box.bottom, visibleBottom) - Math.max(box.top, visibleTop);
    if (visible > best) {
      best = visible;
      current = box.tab;
    }
  }
  return current;
}
