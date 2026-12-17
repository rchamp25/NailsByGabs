"use client";

import { usePathname } from "next/navigation";

import { BookCtaBar, BookCtaFloat } from "@/components/book-cta-bar";

/**
 * The floating "Book appointment" button, on every page except where it would
 * be redundant: the booking page itself and the sign-in pages. The owner never
 * sees it (owners manage slots rather than book). `mobile` renders the phone
 * version for the layout's #mobile-float-slot; otherwise the desktop one.
 */
export function GlobalBookCta({ isOwner, mobile = false }: { isOwner: boolean; mobile?: boolean }) {
  const pathname = usePathname();
  if (isOwner || pathname.startsWith("/book") || pathname.startsWith("/auth")) return null;
  return mobile ? <BookCtaFloat /> : <BookCtaBar />;
}
