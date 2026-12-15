"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useCallback, useId, useLayoutEffect, useMemo, useRef, useState } from "react";

import { GLIDE_EASE } from "@/components/motion/flip";
import { Button } from "@/components/ui/button";
import { bookingHrefForSet, FINGERS, type SlotSet } from "@/lib/slot-sets";

import {
  neighbourNail,
  REDUCED_MOTION_QUERY,
  restingStrips,
  SlotReels,
  type ReelStrip,
} from "./slot-reels";

const FILLER_COUNT = 12;
/** The stats line only reads well once there are plenty of sets. */
const MIN_SETS_FOR_STATS = 8;

type MachineState = {
  current: SlotSet;
  landed: boolean;
  count: number;
  spin: { target: SlotSet; strips: ReelStrip[] } | null;
};

function spinStrips(pool: readonly SlotSet[], current: SlotSet, target: SlotSet): ReelStrip[] {
  const allNails = pool.flatMap((set) => FINGERS.map((finger) => set.nails[finger]));
  const offset = Math.floor(Math.random() * allNails.length);

  return FINGERS.map((finger, reel) => {
    const fillers = Array.from(
      { length: FILLER_COUNT },
      (_, i) => allNails[(offset + i * 7 + reel * 3) % allNails.length]
    );
    // The filler just before the target is its resting neighbour, so landing never jumps.
    fillers[FILLER_COUNT - 1] = neighbourNail(pool, target, finger, -1);
    return [
      neighbourNail(pool, current, finger, -1),
      current.nails[finger],
      ...fillers,
      target.nails[finger],
      neighbourNail(pool, target, finger, 1),
    ];
  });
}

export function NailSlotMachine({ pool }: { pool: readonly SlotSet[] }) {
  const headingId = useId();
  const [state, setState] = useState<MachineState | null>(() =>
    pool[0] ? { current: pool[0], landed: false, count: 0, spin: null } : null
  );

  const strips = useMemo(
    () => (state ? state.spin?.strips ?? restingStrips(pool, state.current) : []),
    [pool, state]
  );

  // When "Book this set" appears or goes, the Spin button glides to its new
  // spot instead of jumping (FLIP). Positions are offsets within the button
  // row, so page scroll doesn't affect them.
  const showBook = Boolean(state?.landed && !state.spin);
  const spinButton = useRef<HTMLButtonElement>(null);
  const spinPos = useRef<{ x: number; y: number; book: boolean } | null>(null);
  useLayoutEffect(() => {
    const el = spinButton.current;
    if (!el) return;
    const prev = spinPos.current;
    const next = { x: el.offsetLeft, y: el.offsetTop, book: showBook };
    spinPos.current = next;
    if (!prev || prev.book === showBook) return;
    if (window.matchMedia(REDUCED_MOTION_QUERY).matches) return;
    const dx = prev.x - next.x;
    const dy = prev.y - next.y;
    if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
    el.animate([{ translate: `${dx}px ${dy}px` }, { translate: "0 0" }], {
      // An even slide (ease-in-out), not a fast-out curve that reads as a jump.
      duration: 750,
      easing: GLIDE_EASE,
    });
  });

  const landSpin = useCallback(() => {
    setState((prev) =>
      prev?.spin
        ? { current: prev.spin.target, landed: true, count: prev.count + 1, spin: null }
        : prev
    );
  }, []);

  if (!state) return null;
  const { current, landed, count, spin } = state;

  function startSpin() {
    if (!state || state.spin) return;
    const choices = pool.length > 1 ? pool.filter((set) => set.id !== current.id) : pool;
    const target = choices[Math.floor(Math.random() * choices.length)];

    if (window.matchMedia(REDUCED_MOTION_QUERY).matches) {
      setState({ current: target, landed: true, count: count + 1, spin: null });
      return;
    }
    setState({ ...state, spin: { target, strips: spinStrips(pool, current, target) } });
  }

  return (
    <section aria-labelledby={headingId} className="slot-section">
      <div className="slot-intro">
        <div>
          <p className="section-kicker text-accent text-xs font-medium uppercase md:text-sm">
            Your next set
          </p>
          <h2 id={headingId} className="slot-heading">
            Can&rsquo;t pick a set?{" "}
            <br />
            <em>Spin</em> for it.
          </h2>
        </div>
        <div className="slot-intro-copy">
          <p>
            {/* Inspiration sets (other artists' designs) are sets Gabs can do, not ones she has done. */}
            Every reel is one finger. Hit Spin on top of the machine to land on a full set Gabs{" "}
            {pool.every((set) => set.source === "portfolio") ? "has done" : "can do"}, then book it in a tap.
          </p>
          {pool.length >= MIN_SETS_FOR_STATS && (
            <dl className="slot-stats">
              <div>
                <dt>sets</dt>
                <dd>{pool.length}</dd>
              </div>
              <div>
                <dt>nails per spin</dt>
                <dd>5</dd>
              </div>
            </dl>
          )}
        </div>
      </div>

      <div
        className="slot-drum-stage"
        data-spinning={spin ? "" : undefined}
        data-fresh={count === 0 && !spin ? "" : undefined}
      >
        <div className="slot-drum">
          <button
            type="button"
            className="slot-drum-plunger"
            aria-disabled={Boolean(spin)}
            onClick={startSpin}
          >
            <span className="slot-cap">
              <span className="slot-cap-label">Spin</span>
            </span>
          </button>
          <span className="slot-drum-cap" data-side="left" aria-hidden="true" />
          <span className="slot-drum-cap" data-side="right" aria-hidden="true" />
          <div className="slot-drum-frame">
            <SlotReels strips={strips} spinning={Boolean(spin)} onSettled={landSpin} />
          </div>
        </div>
      </div>

      <div className="slot-result">
        {landed && !spin ? (
          <p className="font-serif text-primary text-2xl font-semibold md:text-3xl">
            Love this set?
          </p>
        ) : (
          <p className="text-muted-foreground text-sm">
            {spin ? "Spinning…" : "Five nails, one finished set."}
          </p>
        )}
        <div className="flex flex-wrap justify-center gap-3">
          {landed && !spin && (
            <Button asChild size="lg" className="slot-book-zoom h-11 rounded-full px-6">
              <Link href={bookingHrefForSet(current.id)}>
                Book this set <ArrowRight aria-hidden="true" />
              </Link>
            </Button>
          )}
          <Button
            ref={spinButton}
            type="button"
            size="lg"
            variant={landed ? "outline" : "default"}
            className="h-11 min-w-32 rounded-full px-6"
            aria-disabled={Boolean(spin)}
            onClick={startSpin}
          >
            {landed ? "Spin again" : "Spin"}
          </Button>
        </div>
      </div>

      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {landed && !spin && (
          <span key={count}>
            New set: {FINGERS.length} nails, one per finger. Book this set or spin again.
          </span>
        )}
      </div>
    </section>
  );
}
