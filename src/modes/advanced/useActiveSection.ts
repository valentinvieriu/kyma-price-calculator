import { useEffect, useRef, useState } from 'react';
import { activeTab, TABS } from './activeSection';

// The tab of the section being read follows the scroll.
export default function useActiveSection() {
  const [active, setActive] = useState<string>(TABS[0].id);
  const holdUntil = useRef(0);
  useEffect(() => {
    const strip = document.querySelector('.advanced-strip');
    let scroller: HTMLElement | null = null;
    let frame = 0;
    const update = () => {
      // A tab that was just clicked keeps its mark while the page scrolls to
      // it, even when the page ends before the section reaches the top.
      if (Date.now() < holdUntil.current || !scroller) return;
      const bounds = scroller.getBoundingClientRect();
      setActive(
        activeTab({
          boxes: TABS.map(({ id }) => {
            const rect = document.getElementById(id)?.getBoundingClientRect();
            return rect
              ? { tab: id, top: rect.top, bottom: rect.bottom }
              : null;
          }),
          line: bounds.top + 190,
          atEnd:
            scroller.scrollTop + scroller.clientHeight >=
            scroller.scrollHeight - 4,
          // The sticky strip covers the top of the scroller.
          visibleTop: strip?.getBoundingClientRect().bottom ?? bounds.top,
          visibleBottom: bounds.bottom,
          firstTab: TABS[0].id,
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
