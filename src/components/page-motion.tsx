"use client";

import { usePathname } from "next/navigation";

type PageMotionProps = {
  children: React.ReactNode;
  /** Rendered after the page, in the same wrapper: the footer and Book button. */
  after?: React.ReactNode;
};

export function PageMotion({ children, after }: PageMotionProps) {
  const pathname = usePathname();

  return (
    // One wrapper for page + footer, and the page's elements are its direct
    // children, so a sticky page element (the phone header) stays stuck
    // through the footer. Grows to fill short pages but never shrinks; the
    // footer's margin-top: auto keeps it at the bottom of short pages.
    <div key={pathname} className="animate-page-enter flex min-h-0 flex-[1_0_auto] flex-col">
      {children}
      {after}
    </div>
  );
}
