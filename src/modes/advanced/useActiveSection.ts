import { useEffect, useRef, useState } from 'react';
import { activeTab, SECTIONS, TABS } from './activeSection';

// The tab strip (45px) that stays below the title at the top of the page.
const TABS_HEIGHT = 45;

// The title's height is measured at runtime into a variable on the floorplan.
function stickyHeight() {
  const floorplan = document.querySelector('.floorplan');
  const title = floorplan
    ? parseFloat(
        getComputedStyle(floorplan).getPropertyValue('--kpc-title-height'),
      )
    : NaN;
  return (Number.isFinite(title) ? title : 76) + TABS_HEIGHT;
}

// The tab of the section being read follows the scroll.
export default function useActiveSection() {
  const [active, setActive] = useState(TABS[0].id);
  const holdUntil = useRef(0);
  useEffect(() => {
    let scroller: HTMLElement | null = null;
    let frame = 0;
    const update = () => {
      // A tab that was just clicked keeps its mark while the page scrolls to
      // it, even when the page ends before the section reaches the top.
      if (Date.now() < holdUntil.current || !scroller) return;
      const bounds = scroller.getBoundingClientRect();
      setActive(
        activeTab({
          boxes: SECTIONS.map(({ id, tab }) => {
            const rect = document.getElementById(id)?.getBoundingClientRect();
            return rect ? { tab, top: rect.top, bottom: rect.bottom } : null;
          }),
          line: bounds.top + 190,
          atEnd:
            scroller.scrollTop + scroller.clientHeight >=
            scroller.scrollHeight - 4,
          // The sticky title and tabs cover the top of the scroller.
          visibleTop: bounds.top + stickyHeight(),
          visibleBottom: bounds.bottom,
          firstTab: SECTIONS[0].tab,
        }),
      );
    };
    // The page's scroller lives in the dynamic page's shadow root, which
    // exists a moment after this component mounts.
    const attach = () => {
      scroller =
        document
          .querySelector('.advanced-page')
          ?.shadowRoot?.querySelector<HTMLElement>(
            '.ui5-dynamic-page-scroll-container',
          ) ?? null;
      if (scroller)
        scroller.addEventListener('scroll', update, { passive: true });
      else frame = requestAnimationFrame(attach);
    };
    attach();
    return () => {
      cancelAnimationFrame(frame);
      scroller?.removeEventListener('scroll', update);
    };
  }, []);
  const choose = (id: string) => {
    holdUntil.current = Date.now() + 1200;
    setActive(id);
  };
  return [active, choose] as const;
}
