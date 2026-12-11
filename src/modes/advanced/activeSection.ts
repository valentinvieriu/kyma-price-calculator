// Four tabs for the six sections, to jump to them: the page is long. A tab
// also stays marked while a section it covers is being read: the Cluster
// picture shows the pools, and Storage and Services are read together.
// `phoneText` is the short text for phones, where all four tabs must fit.
export const TABS = [
  {
    id: 'node-pools-section',
    text: 'Node Pools',
    phoneText: 'Pools',
    covers: ['node-pools-section', 'cluster-section'],
  },
  {
    id: 'storage-section',
    text: 'Storage and Services',
    phoneText: 'Storage',
    covers: ['storage-section', 'services-section'],
  },
  {
    id: 'billing-section',
    text: 'Billing',
    phoneText: 'Billing',
    covers: ['billing-section'],
  },
  {
    id: 'provision-section',
    text: 'Provisioning',
    phoneText: 'Provision',
    covers: ['provision-section'],
  },
];

// The sections in the order of the page, each with the tab that covers it.
export const SECTIONS = TABS.flatMap(({ id, covers }) =>
  covers.map((section) => ({ id: section, tab: id })),
);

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

  const area = new Map<string, number>();
  for (const box of boxes) {
    if (!box) continue;
    const visible =
      Math.min(box.bottom, visibleBottom) - Math.max(box.top, visibleTop);
    if (visible > 0) area.set(box.tab, (area.get(box.tab) ?? 0) + visible);
  }
  let best = 0;
  for (const [tab, visible] of area) {
    if (visible > best) {
      best = visible;
      current = tab;
    }
  }
  return current;
}
