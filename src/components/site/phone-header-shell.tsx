"use client";

import { useEffect, useRef, useState } from "react";

/** Scroll distance (px) in one direction before the header hides or returns. */
const THRESHOLD = 8;

/**
 * The phone header's <header>: pinned (sticky) at the top of the scroll
 * region, it slides away while the visitor scrolls down and comes back as
 * soon as they scroll up, so the account link and socials are always one
 * small scroll away without taking reading space. Always shown near the top
 * of the page and while it holds focus. With reduced motion it simply stays
 * pinned. Styles: .phone-header in globals.css.
 *
 * Phones only: on desktop the header is hidden (md:hidden) and the window
 * scrolls, not .app-scroll-region.
 */
export function PhoneHeaderShell({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLElement>(null);
  const [hidden, setHidden] = useState(false);
  // Mirrors `hidden` for the scroll handler, which subscribes once.
  const hiddenRef = useRef(false);
  const setHiddenOnce = (next: boolean) => {
    if (next !== hiddenRef.current) {
      hiddenRef.current = next;
      setHidden(next);
    }
  };

  useEffect(() => {
    const header = ref.current;
    const region = header?.closest<HTMLElement>(".app-scroll-region");
    if (!header || !region) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");

    let anchor = region.scrollTop;
    let queued = false;
    const set = (next: boolean) => {
      if (next !== hiddenRef.current) {
        hiddenRef.current = next;
        setHidden(next);
      }
    };

    const update = () => {
      queued = false;
      // Clamp so iOS rubber-banding past either end never reads as a
      // direction change.
      const max = region.scrollHeight - region.clientHeight;
      const y = Math.min(Math.max(region.scrollTop, 0), Math.max(max, 0));
      if (reduce.matches || y <= header.offsetHeight || header.contains(document.activeElement)) {
        set(false);
        anchor = y;
        return;
      }
      const moved = y - anchor;
      if (moved > THRESHOLD) {
        set(true);
        anchor = y;
      } else if (moved < -THRESHOLD) {
        set(false);
        anchor = y;
      } else if ((hiddenRef.current && moved > 0) || (!hiddenRef.current && moved < 0)) {
        // Still going the same way: keep the anchor at the furthest point so
        // a reversal is measured from where it turned.
        anchor = y;
      }
    };

    const onScroll = () => {
      if (!queued) {
        queued = true;
        requestAnimationFrame(update);
      }
    };
    region.addEventListener("scroll", onScroll, { passive: true });
    return () => region.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      ref={ref}
      className={className}
      data-hidden={hidden ? "" : undefined}
      onFocusCapture={() => setHiddenOnce(false)}
    >
      {children}
    </header>
  );
}
