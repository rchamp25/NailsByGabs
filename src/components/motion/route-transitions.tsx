"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

const MAX_WAIT_MS = 1200;

/**
 * Cross-fades between pages with the View Transitions API (styles in
 * src/styles/motion.css). Next's own support needs the experimental React
 * build, so instead this starts a transition when a Next <Link> navigates
 * (its click handler calls preventDefault, which is how we recognise it) or
 * on back/forward, and finishes it when the new pathname commits. If the
 * navigation takes too long, the transition is released after MAX_WAIT_MS so
 * the page never feels frozen. Does nothing without browser support or with
 * reduced motion.
 */
export function RouteTransitions() {
  const pathname = usePathname();
  const finish = useRef<(() => void) | null>(null);

  useEffect(() => {
    finish.current?.();
    finish.current = null;
  }, [pathname]);

  useEffect(() => {
    if (typeof document.startViewTransition !== "function") return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");

    function begin() {
      if (reduce.matches || finish.current) return;
      const done = new Promise<void>((resolve) => {
        finish.current = resolve;
        window.setTimeout(() => {
          if (finish.current === resolve) finish.current = null;
          resolve();
        }, MAX_WAIT_MS);
      });
      document.startViewTransition(() => done);
    }

    function onClick(event: MouseEvent) {
      // Runs after React's handlers (both on document, React's first), so a
      // Next <Link> navigation has already called preventDefault.
      if (!event.defaultPrevented || event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const anchor = (event.target as Element | null)?.closest?.("a[href]");
      if (!(anchor instanceof HTMLAnchorElement) || anchor.target === "_blank") return;
      const url = new URL(anchor.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      if (url.pathname === window.location.pathname) return;
      begin();
    }

    function onPopState(event: PopStateEvent) {
      // iOS swipe-back already animates the page; a cross-fade on top of it
      // looks like a glitch.
      if ((event as PopStateEvent & { hasUAVisualTransition?: boolean }).hasUAVisualTransition) return;
      begin();
    }

    document.addEventListener("click", onClick);
    window.addEventListener("popstate", onPopState);
    return () => {
      document.removeEventListener("click", onClick);
      window.removeEventListener("popstate", onPopState);
    };
  }, []);

  return null;
}
