"use client";

import { Sparkles, XIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";

/**
 * Pages where the popup never opens: the sale page itself, sign-in, and
 * booking (its own dialogs would fight a timed popup's focus trap). Only
 * /cuticle-oil also marks the sale as seen; /book does not.
 */
function isQuietPath(pathname: string): boolean {
  return (
    pathname.startsWith("/cuticle-oil") ||
    pathname.startsWith("/auth") ||
    pathname.startsWith("/book")
  );
}

/**
 * Cuticle oil sale popup, rendered by the root layout while Gabs has the sale
 * switched on (migration 022). Opens once per visit: closing it, or visiting
 * /cuticle-oil, remembers it in sessionStorage, so it returns only in a new
 * tab or browser session. The key includes the percent, so a new sale shows
 * again.
 */
export function CuticleOilSalePopup({ percent }: { percent: number }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const storageKey = `nbg-oil-sale-seen-${percent}`;

  useEffect(() => {
    let seen = false;
    try {
      seen = window.sessionStorage.getItem(storageKey) === "1";
      // Reaching the sale page counts as seeing the sale.
      if (!seen && pathname.startsWith("/cuticle-oil")) {
        window.sessionStorage.setItem(storageKey, "1");
        seen = true;
      }
    } catch {
      // Storage blocked (some private modes): the popup can still open once per page load.
    }
    if (seen || isQuietPath(pathname)) return;

    // A short pause, so the page appears before the popup.
    const timer = window.setTimeout(() => setOpen(true), 1200);
    return () => window.clearTimeout(timer);
  }, [pathname, storageKey]);

  // The window doesn't scroll on phones; only .app-scroll-region does. Lock it
  // while the popup is open, then restore whatever inline value it had.
  useEffect(() => {
    if (!open) return;
    const region = document.querySelector<HTMLElement>(".app-scroll-region");
    if (!region) return;
    const previous = region.style.overflow;
    region.style.overflow = "hidden";
    return () => {
      region.style.overflow = previous;
    };
  }, [open]);

  function handleOpenChange(next: boolean) {
    setOpen(next);
    if (!next) {
      try {
        window.sessionStorage.setItem(storageKey, "1");
      } catch {
        // See above.
      }
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        showCloseButton={false}
        // Focus the dialog itself on open, not the X: auto-focusing the X drew
        // its focus ring before anyone had touched the page. Tab still reaches it.
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          (event.currentTarget as HTMLElement | null)?.focus();
        }}
        className="max-h-[calc(100dvh-2rem)] gap-0 overflow-hidden rounded-2xl outline-none border-accent/40 bg-card p-0 text-center sm:max-w-md"
      >
        {/*
          A full-size tap target for the X, rather than the dialog's small default.
          It sits outside the scrolling wrapper below, so it stays put on short
          screens. The top offset keeps it clear of a notch when the card fills
          the visible area (the card sits 1rem below the top edge then).
        */}
        <DialogClose className="ring-ring text-muted-foreground hover:text-foreground absolute top-[max(0.5rem,calc(env(safe-area-inset-top)_-_1rem))] right-2 z-10 inline-flex size-11 items-center justify-center rounded-full transition-colors hover:bg-secondary focus-visible:ring-2 focus-visible:outline-hidden">
          <XIcon className="size-5" aria-hidden />
          <span className="sr-only">Close</span>
        </DialogClose>

        <div className="grid max-h-[calc(100dvh-2rem)] gap-5 overflow-y-auto overscroll-contain px-6 pt-8 pb-6">
          <Sparkles className="text-accent mx-auto size-8" aria-hidden />
          <div className="space-y-2">
            <p className="text-xs font-semibold tracking-[0.2em] text-accent uppercase">Sale</p>
            <DialogTitle className="font-serif text-4xl leading-tight text-primary">
              {percent}% off all cuticle oil
            </DialogTitle>
            <DialogDescription className="text-base">
              Every scent is {percent}% off for a limited time.
            </DialogDescription>
          </div>
          <Button asChild size="lg" className="mx-auto min-h-11 rounded-full px-8">
            <Link href="/cuticle-oil" onClick={() => handleOpenChange(false)}>
              Shop cuticle oil
            </Link>
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
