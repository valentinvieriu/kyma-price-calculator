import { useEffect, useRef, useState } from 'react';
import { activeTab, guidedTabs } from './guidedActiveSection';
import { ANCHORS } from '../../components/anchors';

// Tracks the visible guided section tab as the user scrolls.
export default function useGuidedActiveSection(hasPriority: boolean) {
  const tabs = guidedTabs(hasPriority);
  const [active, setActive] = useState<string>(ANCHORS.guidedApps);
  const holdUntil = useRef(0);

  useEffect(() => {
    const strip = document.querySelector('.guided-strip');
    let scroller: HTMLElement | null = null;
    let frame = 0;
    const update = () => {
      if (Date.now() < holdUntil.current || !scroller) return;
      const bounds = scroller.getBoundingClientRect();
      setActive(
        activeTab({
          boxes: tabs.map(({ id }) => {
            const rect = document.getElementById(id)?.getBoundingClientRect();
            return rect
              ? { tab: id, top: rect.top, bottom: rect.bottom }
              : null;
          }),
          line: bounds.top + 190,
          atEnd:
            scroller.scrollTop + scroller.clientHeight >=
            scroller.scrollHeight - 4,
          visibleTop: strip?.getBoundingClientRect().bottom ?? bounds.top,
          visibleBottom: bounds.bottom,
          firstTab: tabs[0].id,
        }),
      );
    };
    const attach = () => {
      scroller =
        document
          .querySelector('.guided-page')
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
    // Re-attach only when hasPriority changes (tabs change).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasPriority]);

  const choose = (id: string) => {
    holdUntil.current = Date.now() + 1200;
    setActive(id);
  };
  return [active, choose] as const;
}
