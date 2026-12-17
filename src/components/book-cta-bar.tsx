import Link from "next/link";
import { CalendarHeart } from "lucide-react";

import { Button } from "@/components/ui/button";

function BookCtaButton() {
  return (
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
  );
}

/**
 * Desktop Book button. It must be the last child of the page wrapper (after
 * the footer): a sticky element only floats while its own spot is further
 * down the page, so anywhere earlier it parks there and scrolls away. It is
 * zero-height (the button overflows upward) so it never adds an empty strip
 * above the footer. Do not wrap it in ScrollReveal (overflow: hidden breaks
 * sticky). It also gives the footer extra bottom room (.book-cta-float in
 * globals.css) so the button never covers the bottom row; that applies on
 * phones too, where BookCtaFloat covers the same spot.
 */
export function BookCtaBar() {
  return (
    <div className="book-cta-float pointer-events-none sticky bottom-6 z-30 hidden h-0 items-end justify-end overflow-visible px-6 md:flex">
      <BookCtaButton />
    </div>
  );
}

/**
 * Phone Book button, rendered in the layout's #mobile-float-slot. That layer
 * sits outside the scroll region, so the button stays put on screen: it never
 * parks mid-page and doesn't ride along when the page bounces past its end.
 */
export function BookCtaFloat() {
  return (
    <div className="flex justify-center px-4">
      <BookCtaButton />
    </div>
  );
}
