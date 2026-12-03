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

/** Pages where the popup never opens: the sale page itself, and sign-in. */
function isQuietPath(pathname: string): boolean {
  return pathname.startsWith("/cuticle-oil") || pathname.startsWith("/auth");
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
        className="gap-5 rounded-2xl border-accent/40 bg-card px-6 pt-8 pb-6 text-center sm:max-w-md"
      >
        {/* A full-size tap target for the X, rather than the dialog's small default. */}
        <DialogClose className="ring-ring text-muted-foreground hover:text-foreground absolute top-2 right-2 inline-flex size-11 items-center justify-center rounded-full transition-colors hover:bg-secondary focus-visible:ring-2 focus-visible:outline-hidden">
          <XIcon className="size-5" aria-hidden />
          <span className="sr-only">Close</span>
        </DialogClose>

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
        <Button asChild size="lg" className="mx-auto rounded-full px-8">
          <Link href="/cuticle-oil" onClick={() => handleOpenChange(false)}>
            Shop cuticle oil
          </Link>
        </Button>
      </DialogContent>
    </Dialog>
  );
}
