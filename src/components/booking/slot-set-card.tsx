"use client";

import { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import { Sparkles, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  clearStoredSlotSetId,
  readStoredSlotSetId,
  slotSetNails,
  storeSlotSetId,
} from "@/lib/slot-set-booking";
import { SLOT_SET_QUERY_PARAM, getSlotSet, type SlotSet } from "@/lib/slot-sets";

const NAIL_SIZES = {
  sm: { width: 24, height: 40, className: "h-10 w-6" },
  md: { width: 36, height: 60, className: "h-[3.75rem] w-9 sm:h-[4.5rem] sm:w-[2.7rem]" },
} as const;

/** The five cut-outs in a row, thumb to pinky. */
export function SlotSetNails({ set, size = "md" }: { set: SlotSet; size?: keyof typeof NAIL_SIZES }) {
  const { width, height, className } = NAIL_SIZES[size];
  return (
    <ul className="flex items-end gap-1.5 sm:gap-2" aria-label={`${set.name}, five nails`}>
      {slotSetNails(set).map(({ finger, src }) => (
        <li key={finger} className={cn("relative shrink-0", className)}>
          <Image
            src={src}
            alt=""
            width={width}
            height={height}
            unoptimized={src.endsWith(".svg")}
            className="size-full object-contain drop-shadow-sm"
          />
        </li>
      ))}
    </ul>
  );
}

/** "Your set" card on /book and in the reserve dialog, with a remove button. */
export function ChosenSlotSetCard({
  set,
  onClear,
  compact = false,
  className,
}: {
  set: SlotSet;
  onClear: () => void;
  compact?: boolean;
  className?: string;
}) {
  return (
    <section
      aria-label="Your nail set"
      className={cn(
        "flex flex-col gap-3 rounded-2xl border border-border bg-card sm:flex-row sm:items-center sm:justify-between",
        compact ? "p-3" : "p-4 md:p-5",
        className
      )}
    >
      <div className="flex min-w-0 flex-col gap-2">
        <p className="kicker flex items-center gap-1.5">
          <Sparkles className="size-3.5" aria-hidden />
          Your set
        </p>
        <p className={cn("font-serif leading-tight text-foreground", compact ? "text-lg" : "text-2xl")}>
          {set.name}
        </p>
        {!compact && (
          <p className="text-muted-foreground text-sm">
            Gabs will see this set with your booking.
          </p>
        )}
      </div>
      <div className="flex items-center justify-between gap-3 sm:justify-end">
        <SlotSetNails set={set} size={compact ? "sm" : "md"} />
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onClear}
          className="min-h-11 min-w-11 shrink-0 text-muted-foreground hover:text-foreground"
          aria-label={`Remove ${set.name} from this booking`}
        >
          <X className="size-4" aria-hidden />
          <span className={compact ? "sr-only" : "max-sm:sr-only"}>Remove</span>
        </Button>
      </div>
    </section>
  );
}

/** Saved set on an existing appointment; nothing for no set or a retired id. */
export function BookedSlotSet({ slotSetId }: { slotSetId: string | null | undefined }) {
  const set = getSlotSet(slotSetId);
  if (!set) return null;
  return (
    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5">
      <p className="text-sm">
        <span className="text-muted-foreground">Nail set:</span>{" "}
        <span className="font-medium text-primary">{set.name}</span>
      </p>
      <SlotSetNails set={set} size="sm" />
    </div>
  );
}

/**
 * The set a client carries into booking: `?set=` from the server when present,
 * otherwise sessionStorage, which survives the sign-in redirect. Disabled for
 * the owner, who never books with a set.
 */
export function useChosenSlotSet(initialId: string | null, enabled = true) {
  const [setId, setSetId] = useState<string | null>(enabled ? initialId : null);

  useEffect(() => {
    if (!enabled) return;
    if (initialId) {
      storeSlotSetId(initialId);
      return;
    }
    const stored = readStoredSlotSetId();
    if (stored) setSetId(stored);
  }, [enabled, initialId]);

  const clear = useCallback(() => {
    setSetId(null);
    clearStoredSlotSetId();
    const url = new URL(window.location.href);
    if (url.searchParams.has(SLOT_SET_QUERY_PARAM)) {
      url.searchParams.delete(SLOT_SET_QUERY_PARAM);
      window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
    }
  }, []);

  return { set: enabled ? getSlotSet(setId) : null, clear };
}

/** Signed-out /book: remember the set for after sign-in and show what's waiting. */
export function SignedOutSlotSet({ initialId }: { initialId: string | null }) {
  const { set, clear } = useChosenSlotSet(initialId);
  if (!set) return null;
  return (
    <div className="flex w-full max-w-lg flex-col gap-2">
      <ChosenSlotSetCard set={set} onClear={clear} />
      <p className="text-muted-foreground text-sm">
        Sign in to book it. We&apos;ll remember your set while this tab is open.
      </p>
    </div>
  );
}
