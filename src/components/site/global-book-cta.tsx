"use client";

import { usePathname } from "next/navigation";

import { BookCtaBar } from "@/components/book-cta-bar";

/**
 * The floating "Book appointment" button, on every page except where it would
 * be redundant: the booking page itself and the sign-in pages. The owner never
 * sees it (owners manage slots rather than book).
 */
export function GlobalBookCta({ isOwner }: { isOwner: boolean }) {
  const pathname = usePathname();
  if (isOwner || pathname.startsWith("/book") || pathname.startsWith("/auth")) return null;
  return <BookCtaBar />;
}
