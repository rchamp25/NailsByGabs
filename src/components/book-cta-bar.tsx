import Link from "next/link";
import { CalendarHeart } from "lucide-react";

import { Button } from "@/components/ui/button";

/**
 * Always-visible Book button. It must be the last child of the scroll region
 * (after the footer): a sticky element only floats while its own spot is
 * further down the page, so anywhere earlier it parks there and scrolls away.
 * The footer gets extra bottom room while it is shown (.book-cta-float in
 * globals.css) so the button never covers the bottom row. It uses position: sticky rather than fixed: on mobile the page
 * scrolls inside .app-scroll-region (not the window) and PageMotion leaves a
 * transform on an ancestor, both of which break position: fixed, especially
 * in Instagram's in-app browser. Sticky follows the nearest scroll container,
 * so it rests just above the bottom nav on mobile and the viewport bottom on
 * desktop. It is zero-height (the button overflows upward) so it never adds
 * an empty strip above the footer. Do not wrap it in ScrollReveal (overflow: hidden breaks sticky).
 */
export function BookCtaBar() {
  return (
    <div className="book-cta-float pointer-events-none sticky bottom-3 z-30 flex h-0 items-end justify-center overflow-visible px-4 md:bottom-6 md:justify-end md:px-6">
      <Button
        asChild
        size="lg"
        className="book-cta-glow pointer-events-auto rounded-full px-6"
      >
        <Link href="/book">
          <CalendarHeart aria-hidden />
          Book appointment
        </Link>
      </Button>
    </div>
  );
}
