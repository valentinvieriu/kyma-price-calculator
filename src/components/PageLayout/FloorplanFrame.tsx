import { ReactNode } from 'react';
import './FloorplanFrame.css';

// Scrolling with a floorplan
// --------------------------
// `DynamicPage` and `Wizard` scroll inside themselves, so they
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
//     floorplan's sticky strip or title is cleared by `scroll-margin-top` on targets;
//   - an `IntersectionObserver` must pass `root: pageScroller()` (null, which
//     means the window, outside a floorplan).
//
// No floorplan has a title bar: the shell bar is the only sticky chrome above
// the content (Advanced adds its strip of tabs), so what sticks or jumps clears
// `--shell-height` and nothing else.

export default function FloorplanFrame({ children }: { children: ReactNode }) {
  return (
    <div className="floorplan" data-floorplan>
      {children}
    </div>
  );
}
