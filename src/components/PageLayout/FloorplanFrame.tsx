import { ReactNode, useEffect, useRef } from 'react';
import './FloorplanFrame.css';

// Scrolling with a floorplan
// --------------------------
// `ObjectPage`, `DynamicPage` and `Wizard` scroll inside themselves, so they
// need a box of fixed height: this frame is the viewport below the shell bar
// (`--shell-height`), and the window itself no longer scrolls while one is
// shown. Modes that have not moved to a floorplan still scroll the window.
//
// Anything that moves the page therefore asks `utils/pageScroller`, never
// `window` directly:
//   - `scrollPageToTop()` (urlSync, on a mode change) resets the window and
//     the floorplan's own scroller;
//   - `scrollToElement()` uses `scrollIntoView`, which scrolls whichever
//     ancestor scrolls, so jumping to a section works in both worlds; the
//     floorplan's sticky title is cleared by `scroll-margin-top` on targets;
//   - an `IntersectionObserver` must pass `root: pageScroller()` (null, which
//     means the window, outside a floorplan).
//
// The page title sticks at the top of that scroller, and tabs and side cards
// stick below it. Its height is `--kpc-title-height`, measured here from the
// rendered title, because a heading may wrap (on phones it often does).
const TITLE_SELECTOR =
  'ui5-dynamic-page-title, [data-component-name="ObjectPageTopHeader"]';

function useTitleHeight() {
  const frameRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;
    let observed: Element | null = null;
    const resize = new ResizeObserver(([entry]) => {
      const height = entry.target.getBoundingClientRect().height;
      if (height > 0) {
        frame.style.setProperty('--kpc-title-height', `${height}px`);
      }
    });
    // The title arrives with the floorplan and is replaced when the mode
    // changes, so follow whichever title is there now.
    const attach = () => {
      const title = frame.querySelector(TITLE_SELECTOR);
      if (title === observed) return;
      if (observed) resize.unobserve(observed);
      observed = title;
      if (title) resize.observe(title);
    };
    const mutations = new MutationObserver(attach);
    mutations.observe(frame, { childList: true, subtree: true });
    attach();
    return () => {
      mutations.disconnect();
      resize.disconnect();
    };
  }, []);
  return frameRef;
}

export default function FloorplanFrame({ children }: { children: ReactNode }) {
  const frameRef = useTitleHeight();
  return (
    <div className="floorplan" data-floorplan ref={frameRef}>
      {children}
    </div>
  );
}
