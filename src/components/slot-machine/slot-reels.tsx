import Image from "next/image";
import { memo, useEffect, useRef } from "react";

import { FINGERS, type Finger, type SlotSet } from "@/lib/slot-sets";

export const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

/**
 * Each reel is a short vertical strip. The landed nail sits in the centre of
 * the drum with the neighbouring nails peeking in above and below.
 * A resting strip is [above, nail, below]; a spinning strip is
 * [above, current, ...fillers, target, below], animated so the focus moves
 * from index 1 to index length - 2.
 */
export type ReelStrip = string[];

const NailCell = memo(function NailCell({ src }: { src: string }) {
  return (
    <div className="slot-drum-cell">
      <div className="slot-drum-nail">
        <Image src={src} alt="" unoptimized fill loading="eager" draggable={false} className="object-contain" />
      </div>
    </div>
  );
});

/** Neighbour of a set's nail on the drum, so a reel always shows nails above and below. */
export function neighbourNail(
  pool: readonly SlotSet[],
  set: SlotSet,
  finger: Finger,
  direction: 1 | -1
): string {
  if (pool.length > 1) {
    const index = Math.max(0, pool.findIndex((candidate) => candidate.id === set.id));
    return pool[(index + direction + pool.length) % pool.length].nails[finger];
  }
  const fingerIndex = FINGERS.indexOf(finger);
  return set.nails[FINGERS[(fingerIndex + direction + FINGERS.length) % FINGERS.length]];
}

export function restingStrips(pool: readonly SlotSet[], set: SlotSet): ReelStrip[] {
  return FINGERS.map((finger) => [
    neighbourNail(pool, set, finger, -1),
    set.nails[finger],
    neighbourNail(pool, set, finger, 1),
  ]);
}

function reelKeyframes(cellCount: number): Keyframe[] {
  // The focus travels from cell 1 to cell (count - 2): that many cells of movement.
  const travel = cellCount - 3;
  const at = (cells: number) => `translate3d(0, ${(-100 * cells) / cellCount}%, 0)`;

  return [
    { transform: at(0), offset: 0, easing: "cubic-bezier(.55, 0, .8, .45)" },
    { transform: at(travel * 0.16), offset: 0.22, easing: "linear" },
    { transform: at(travel * 0.74), offset: 0.6, easing: "cubic-bezier(.15, .55, .35, 1)" },
    { transform: at(travel + 0.12), offset: 0.92, easing: "cubic-bezier(.4, 0, .6, 1)" },
    { transform: at(travel), offset: 1 },
  ];
}

export function SlotReels({
  strips,
  spinning,
  onSettled,
}: {
  strips: ReelStrip[];
  spinning: boolean;
  onSettled: () => void;
}) {
  const bank = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!spinning || !bank.current) return;

    const tracks = [...bank.current.querySelectorAll<HTMLDivElement>(".slot-drum-strip")];
    // The landed nail is second from the end of each strip.
    const targets = tracks.map(
      (track) => track.children[track.childElementCount - 2]?.querySelector("img") ?? null
    );
    const motion = window.matchMedia(REDUCED_MOTION_QUERY);
    const animations: Animation[] = [];
    let done = false;
    let decodeTimeout: number | undefined;

    function settle() {
      if (done) return;
      done = true;
      onSettled();
    }

    function onMotionChange(event: MediaQueryListEvent) {
      if (event.matches) settle();
    }

    async function spin() {
      if (motion.matches) return;

      // A slow or missing image skips the animation instead of locking the controls.
      const decoded = await Promise.race([
        Promise.all(targets.map((image) => image?.decode())).then(
          () => true,
          () => false
        ),
        new Promise<false>((resolve) => {
          decodeTimeout = window.setTimeout(() => resolve(false), 600);
        }),
      ]);
      window.clearTimeout(decodeTimeout);
      if (done || !decoded) return;

      for (const [index, track] of tracks.entries()) {
        animations.push(
          track.animate(reelKeyframes(track.childElementCount), {
            duration: 1650 + index * 210,
            fill: "forwards",
          })
        );
      }
      await Promise.all(animations.map((animation) => animation.finished));
    }

    motion.addEventListener("change", onMotionChange);
    void spin().then(settle, settle);
    return () => {
      done = true;
      window.clearTimeout(decodeTimeout);
      motion.removeEventListener("change", onMotionChange);
      for (const animation of animations) animation.cancel();
    };
  }, [onSettled, spinning, strips]);

  return (
    <div className="slot-drum-reels" ref={bank} aria-hidden="true">
      {strips.map((strip, reel) => (
        <div key={FINGERS[reel]} className="slot-drum-reel">
          <div className="slot-drum-strip" style={{ height: `${strip.length * 58}cqh` }}>
            {strip.map((src, cell) => (
              <NailCell key={`${cell}-${src}`} src={src} />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
