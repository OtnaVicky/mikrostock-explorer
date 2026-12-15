import { useCallback, useLayoutEffect, useRef, useState, type RefObject } from "react";

export interface ScrollMetrics {
  top: number;
  left: number;
  height: number;
  width: number;
}

const EMPTY: ScrollMetrics = { top: 0, left: 0, height: 0, width: 0 };

/**
 * Tracks the scroll position and viewport size of a scroll container.
 * Reads are synchronous (used before paint when focusing an item) while
 * scroll events are coalesced to one state update per animation frame.
 */
export function useScrollMetrics(ref: RefObject<HTMLElement | null>) {
  const [metrics, setMetrics] = useState<ScrollMetrics>(EMPTY);
  const metricsRef = useRef<ScrollMetrics>(EMPTY);

  const read = useCallback(() => {
    const el = ref.current;
    if (!el) return metricsRef.current;
    const next = {
      top: el.scrollTop,
      left: el.scrollLeft,
      height: el.clientHeight,
      width: el.clientWidth,
    };
    metricsRef.current = next;
    return next;
  }, [ref]);

  const sync = useCallback(() => {
    setMetrics(read());
  }, [read]);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    sync();

    let raf = 0;
    const onScroll = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        sync();
      });
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    const ro = new ResizeObserver(() => sync());
    ro.observe(el);
    return () => {
      el.removeEventListener("scroll", onScroll);
      ro.disconnect();
      if (raf) cancelAnimationFrame(raf);
    };
  }, [ref, sync]);

  return { metrics, metricsRef, sync };
}
