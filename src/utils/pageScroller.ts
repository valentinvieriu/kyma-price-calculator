// The element that scrolls the current page: the floorplan's own scroller
// (see components/PageLayout/FloorplanFrame.tsx), or null for the window.
export function pageScroller(): HTMLElement | null {
  const frame = document.querySelector('[data-floorplan]');
  if (!frame) return null;
  // A floorplan scrolls in the first descendant that can scroll (ObjectPage:
  // its root; the section container in IconTabBar mode).
  const stack: Element[] = [...frame.children];
  // (Shadow roots are searched too.)
  while (stack.length) {
    const element = stack.shift()!;
    if (!(element instanceof HTMLElement)) continue;
    const { overflowY } = getComputedStyle(element);
    if (
      (overflowY === 'auto' || overflowY === 'scroll') &&
      element.scrollHeight > element.clientHeight
    ) {
      return element;
    }
    // DynamicPage and Wizard scroll inside their shadow root.
    stack.push(...(element.shadowRoot?.children ?? []), ...element.children);
  }
  return null;
}

export function scrollPageToTop() {
  window.scrollTo(0, 0);
  pageScroller()?.scrollTo(0, 0);
}
