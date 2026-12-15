"use client";

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type RefObject } from "react";
import Image from "next/image";
import Link from "next/link";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";

import { FLIP_EASE, GLIDE_EASE, POP_EASE, isPhone, onScreen, prefersReducedMotion } from "@/components/motion/flip";
import type { TreeOrnament } from "@/lib/holiday-sets";
import { FINGERS, bookingHrefForSet } from "@/lib/slot-sets";

/* --- Geometry (SVG user units; the tree box is VIEW_W x VIEW_H) ------------ */

const VIEW_W = 600;
const VIEW_H = 840;

type Point = readonly [number, number];
type Curve = readonly [Point, Point, Point];

/**
 * Stepped three-tier silhouette with gently concave sides, as two mirrored
 * halves from the top down to the middle of the hem, so both sides draw in
 * together.
 */
const SILHOUETTE = [
  "M300,104 Q348,214 414,300 Q390,292 366,300 Q412,420 488,512 Q458,504 428,514 Q470,640 566,742 Q433,766 300,766",
  "M300,104 Q252,214 186,300 Q210,292 234,300 Q188,420 112,512 Q142,504 172,514 Q130,640 34,742 Q167,766 300,766",
];

/** A row of small dips, read as the bough tips along a tier's hem. */
function scallops(x0: number, x1: number, y: number, count: number, dip: number): string {
  const w = (x1 - x0) / count;
  let d = `M${x0},${y}`;
  for (let i = 0; i < count; i++) {
    d += ` Q${x0 + w * (i + 0.5)},${y + dip} ${x0 + w * (i + 1)},${y}`;
  }
  return d;
}

const BOUGHS = [scallops(186, 414, 300, 6, 13), scallops(112, 488, 512, 10, 13)];

/** Garland swags (quadratic: start, control, end) and the hem the lower lights follow. */
const GARLANDS: Curve[] = [
  [[214, 268], [300, 304], [388, 250]],
  [[146, 470], [300, 520], [456, 452]],
];
const HEM: Curve = [[60, 734], [300, 778], [540, 734]];

function curvePath([a, c, b]: Curve): string {
  return `M${a[0]},${a[1]} Q${c[0]},${c[1]} ${b[0]},${b[1]}`;
}

function pointOn([a, c, b]: Curve, t: number): Point {
  const u = 1 - t;
  return [u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]];
}

function spread(count: number, from: number, to: number): number[] {
  return Array.from({ length: count }, (_, i) => from + ((to - from) * i) / (count - 1));
}

/** Twinkling lights strung along the garlands and the hem. */
const LIGHTS: Point[] = [
  ...spread(5, 0.1, 0.9).map((t) => pointOn(GARLANDS[0], t)),
  ...spread(7, 0.07, 0.93).map((t) => pointOn(GARLANDS[1], t)),
  ...spread(9, 0.04, 0.96).map((t) => pointOn(HEM, t)),
];

/** Five-point star outline around (cx, cy). */
function starPath(cx: number, cy: number, outer: number, inner: number): string {
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    pts.push(`${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`);
  }
  return `M${pts.join(" L")} Z`;
}

const STAR: Point = [300, 60];
const STAR_RAYS = Array.from({ length: 8 }, (_, i) => {
  const a = -Math.PI / 2 + (i * Math.PI) / 4;
  const r0 = 38;
  const r1 = i % 2 === 0 ? 54 : 46;
  const f = (n: number) => n.toFixed(1);
  return `M${f(STAR[0] + r0 * Math.cos(a))},${f(STAR[1] + r0 * Math.sin(a))} L${f(STAR[0] + r1 * Math.cos(a))},${f(STAR[1] + r1 * Math.sin(a))}`;
});

/** Small plain gold baubles that fill the lower corners. */
const BAUBLES: Point[] = [
  [126, 694],
  [474, 694],
];

/**
 * Where the nail ornaments hang, top of the tree first: 1, 2, 3 and 2 across,
 * nested like a honeycomb. (x, y) is the top of the ornament's cap; w is the
 * ornament's width. A nail is about 1.8 times as tall as it is wide.
 */
const SPOTS = [
  { x: 300, y: 178, w: 60 },
  { x: 236, y: 340, w: 64 },
  { x: 364, y: 340, w: 64 },
  { x: 176, y: 526, w: 62 },
  { x: 300, y: 526, w: 62 },
  { x: 424, y: 526, w: 62 },
  { x: 238, y: 650, w: 60 },
  { x: 362, y: 650, w: 60 },
] as const;

const pctX = (x: number) => `${((x / VIEW_W) * 100).toFixed(3)}%`;
const pctY = (y: number) => `${((y / VIEW_H) * 100).toFixed(3)}%`;

/* --- Tree ------------------------------------------------------------------ */

export function OrnamentTreeArt({ ornaments }: { ornaments: TreeOrnament[] }) {
  const hung = ornaments.slice(0, SPOTS.length);
  const treeRef = useRef<HTMLDivElement>(null);
  const nailRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const [drawn, setDrawn] = useState(false);
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  // Draw the tree once, the first time it scrolls into view. Without the
  // motion flag (reduced motion, or the motion script never ran) nothing is
  // hidden, so there is nothing to start.
  useEffect(() => {
    const el = treeRef.current;
    if (!el || !document.documentElement.hasAttribute("data-motion")) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setDrawn(true);
          io.disconnect();
        }
      },
      { threshold: 0.2 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div ref={treeRef} className="ot-tree" data-reveal-off="" data-drawn={drawn ? "" : undefined}>
      <svg className="ot-svg" viewBox={`0 0 ${VIEW_W} ${VIEW_H}`} aria-hidden="true" focusable="false">
        <defs>
          {/* User-space units: a bounding-box gradient drops perfectly
              straight strokes (zero-width boxes). */}
          <linearGradient id="ot-gold" gradientUnits="userSpaceOnUse" x1="120" y1="40" x2="520" y2="820">
            <stop offset="0" className="ot-stop-light" />
            <stop offset="0.55" className="ot-stop-mid" />
            <stop offset="1" className="ot-stop-deep" />
          </linearGradient>
          <linearGradient id="ot-ground" gradientUnits="userSpaceOnUse" x1="140" y1="0" x2="460" y2="0">
            <stop offset="0" className="ot-stop-clear" />
            <stop offset="0.5" className="ot-stop-mid" />
            <stop offset="1" className="ot-stop-clear" />
          </linearGradient>
        </defs>

        <g className="ot-strokes">
          <path className="ot-line ot-ground" d="M140,816 L460,816" pathLength={1} />
          <path className="ot-line ot-trunk" d="M287,768 L287,808 M313,768 L313,808 M268,808 L332,808" pathLength={1} />
          {SILHOUETTE.map((d) => (
            <path key={d} className="ot-line ot-outline" d={d} pathLength={1} />
          ))}
          {BOUGHS.map((d, i) => (
            <path key={d} className="ot-line ot-bough" d={d} pathLength={1} style={{ "--k": i } as CSSProperties} />
          ))}
          {GARLANDS.map((c, i) => (
            <path
              key={i}
              className="ot-line ot-garland"
              d={curvePath(c)}
              pathLength={1}
              style={{ "--k": i } as CSSProperties}
            />
          ))}
          {BAUBLES.map(([x, y], i) => (
            <path
              key={i}
              className="ot-line ot-bauble"
              d={`M${x},${y - 22} L${x},${y - 14} M${x - 13},${y} a13,13 0 1,0 26,0 a13,13 0 1,0 -26,0 M${x - 4},${y - 14} L${x + 4},${y - 14}`}
              pathLength={1}
            />
          ))}
          <path className="ot-line ot-star" d={starPath(STAR[0], STAR[1], 30, 12)} pathLength={1} />
          {STAR_RAYS.map((d) => (
            <path key={d} className="ot-line ot-ray" d={d} pathLength={1} />
          ))}
        </g>
      </svg>

      <span className="ot-star-glow" aria-hidden="true" style={{ left: pctX(STAR[0]), top: pctY(STAR[1]) }} />

      <div className="ot-lights" aria-hidden="true">
        {LIGHTS.map(([x, y], i) => (
          <span key={i} className="ot-light" style={{ left: pctX(x), top: pctY(y), "--i": i } as CSSProperties} />
        ))}
      </div>

      <ul className="ot-ornaments" aria-label="Holiday sets">
        {hung.map((ornament, i) => {
          const spot = SPOTS[i];
          return (
            <li
              key={ornament.key}
              className="ot-orn"
              style={
                {
                  left: pctX(spot.x),
                  top: pctY(spot.y),
                  "--w": (spot.w / VIEW_W) * 100,
                  "--i": i,
                } as CSSProperties
              }
            >
              <button
                type="button"
                className="ot-orn-btn"
                aria-label={`View the ${ornament.set.name} set`}
                aria-haspopup="dialog"
                onClick={() => setOpenIndex(i)}
              >
                <span className="ot-orn-cap" aria-hidden="true" />
                <span
                  className="ot-orn-nail"
                  ref={(el) => {
                    nailRefs.current[i] = el;
                  }}
                >
                  <Image
                    src={ornament.src}
                    alt=""
                    width={140}
                    height={252}
                    unoptimized
                    draggable={false}
                    className="ot-orn-img"
                  />
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      <HolidaySetViewer
        ornaments={hung}
        index={openIndex}
        onIndexChange={setOpenIndex}
        originFor={(i) => nailRefs.current[i] ?? null}
      />
    </div>
  );
}

/* --- Viewer ---------------------------------------------------------------- */

type ViewerProps = {
  ornaments: TreeOrnament[];
  index: number | null;
  onIndexChange: (index: number | null) => void;
  originFor: (index: number) => HTMLElement | null;
};

/**
 * The opened set: all five nails in a row, the set's name and a link to book
 * it. The tapped nail flies out of the tree into its place in the row, turning
 * tip up on the way. Escape, the close button and a backdrop click run the
 * close motion first; focus then returns to the ornament that opened it.
 */
function HolidaySetViewer({ ornaments, index, onIndexChange, originFor }: ViewerProps) {
  const active = index === null ? null : (ornaments[index] ?? null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<(() => void) | null>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);

  function requestClose() {
    if (closeRef.current) closeRef.current();
    else onIndexChange(null);
  }

  return (
    <DialogPrimitive.Root open={active != null} onOpenChange={(open) => !open && requestClose()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay ref={overlayRef} className="ot-lb-overlay" />
        <DialogPrimitive.Content
          className="ot-lb"
          aria-describedby={undefined}
          onCloseAutoFocus={(event) => {
            const target = returnFocusRef.current;
            returnFocusRef.current = null;
            if (target?.isConnected) {
              event.preventDefault();
              target.focus({ preventScroll: true });
            }
          }}
        >
          {active && index !== null ? (
            <ViewerStage
              key={active.key}
              ornament={active}
              getOrigin={() => originFor(index)}
              overlayRef={overlayRef}
              closeRef={closeRef}
              returnFocusRef={returnFocusRef}
              onClosed={() => onIndexChange(null)}
            />
          ) : (
            <DialogPrimitive.Title className="sr-only">Holiday set</DialogPrimitive.Title>
          )}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

type StageProps = {
  ornament: TreeOrnament;
  getOrigin: () => HTMLElement | null;
  overlayRef: RefObject<HTMLDivElement | null>;
  closeRef: RefObject<(() => void) | null>;
  returnFocusRef: RefObject<HTMLElement | null>;
  onClosed: () => void;
};

/** Keyframes that carry the row's nail from the (upside-down) ornament to its place. */
function flyKeyframes(from: DOMRect, to: DOMRect): Keyframe[] {
  const dx = from.left + from.width / 2 - (to.left + to.width / 2);
  const dy = from.top + from.height / 2 - (to.top + to.height / 2);
  const s = from.height / to.height;
  return [
    { translate: `${dx}px ${dy}px`, scale: `${s}`, rotate: "180deg" },
    { translate: "0px 0px", scale: "1", rotate: "0deg" },
  ];
}

function ViewerStage(props: StageProps) {
  const { set, finger } = props.ornament;
  const cardRef = useRef<HTMLDivElement>(null);
  const flyerRef = useRef<HTMLLIElement>(null);
  const latest = useRef(props);
  useLayoutEffect(() => {
    latest.current = props;
  });

  useLayoutEffect(() => {
    const { getOrigin, overlayRef, closeRef, returnFocusRef } = latest.current;
    // Radix moves focus into the dialog in a later effect, so this is still
    // the ornament button.
    if (document.activeElement instanceof HTMLElement && document.activeElement !== document.body) {
      returnFocusRef.current = document.activeElement;
    }
    const card = cardRef.current;
    const flyer = flyerRef.current;
    if (!card || !flyer) return;
    const overlay = overlayRef.current;
    // The card, close button and heading fade up; the other four nails fan out
    // from behind the tapped one; "Book this set" pops in last. The flying nail
    // is never under a fading parent, so it stays solid the whole way.
    const fading = Array.from(card.querySelectorAll<HTMLElement>("[data-ot-fade]"));
    const fanned = Array.from(card.querySelectorAll<HTMLElement>("[data-ot-fan]"));
    const book = card.querySelector<HTMLElement>("[data-ot-pop]");
    const origin = getOrigin();
    let hidden: HTMLElement | null = null;
    let closing = false;
    let anims: Animation[] = [];

    const restore = () => {
      if (hidden) hidden.style.visibility = "";
      hidden = null;
    };

    /** How far each fanned nail sits from the tapped one, so it can start there. */
    const fanOffsets = () => {
      const home = flyer.getBoundingClientRect();
      return fanned.map((el) => {
        const r = el.getBoundingClientRect();
        return home.left + home.width / 2 - (r.left + r.width / 2);
      });
    };

    if (!prefersReducedMotion()) {
      const phone = isPhone();
      // The same even glide as the slot machine's Spin button.
      const duration = phone ? 480 : 600;
      const to = flyer.getBoundingClientRect();
      const from = origin?.getBoundingClientRect();
      const offsets = fanOffsets();
      if (origin && from && onScreen(from)) {
        anims.push(flyer.animate(flyKeyframes(from, to), { duration, easing: GLIDE_EASE }));
        origin.style.visibility = "hidden";
        hidden = origin;
      }
      if (overlay) {
        anims.push(overlay.animate([{ opacity: 0 }, { opacity: 1 }], { duration: phone ? 240 : 320, easing: "ease-out" }));
      }
      fading.forEach((el, i) => {
        anims.push(
          el.animate([{ opacity: 0, translate: "0 10px" }, { opacity: 1, translate: "0 0" }], {
            duration: 340,
            delay: duration * 0.25 + i * 40,
            easing: FLIP_EASE,
            fill: "backwards",
          })
        );
      });
      // Nearest neighbours first, as if the set is being dealt out from the
      // tapped nail once it has nearly landed.
      const fanStart = duration * 0.55;
      fanned.forEach((el, i) => {
        const dx = offsets[i];
        const step = Math.round(Math.abs(dx) / Math.max(1, flyer.offsetWidth)) - 1;
        anims.push(
          el.animate(
            [
              { opacity: 0, translate: `${dx}px 0`, scale: "0.7" },
              { opacity: 1, offset: 0.35 },
              { opacity: 1, translate: "0 0", scale: "1" },
            ],
            { duration: phone ? 340 : 400, delay: fanStart + step * 40, easing: GLIDE_EASE, fill: "backwards" }
          )
        );
      });
      if (book) {
        anims.push(
          book.animate(
            [
              { opacity: 0, scale: "0.55" },
              { opacity: 1, offset: 0.6 },
              { opacity: 1, scale: "1" },
            ],
            { duration: 520, delay: fanStart + 140, easing: POP_EASE, fill: "backwards" }
          )
        );
      }
    }

    closeRef.current = () => {
      if (closing) return;
      closing = true;
      const finish = () => {
        restore();
        latest.current.onClosed();
      };
      if (prefersReducedMotion()) {
        finish();
        return;
      }
      if (anims.some((a) => a.playState === "running")) {
        // Still opening: play it backwards from where it is.
        for (const a of anims) {
          a.effect?.updateTiming({ fill: "both" });
          a.reverse();
        }
      } else {
        const duration = isPhone() ? 400 : 480;
        const to = flyer.getBoundingClientRect();
        const from = origin?.isConnected ? origin.getBoundingClientRect() : null;
        const offsets = fanOffsets();
        const next: Animation[] = [];
        // The fanned nails gather back behind the tapped one as it leaves.
        fanned.forEach((el, i) => {
          next.push(
            el.animate([{ opacity: 1 }, { opacity: 0, translate: `${offsets[i]}px 0`, scale: "0.7" }], {
              duration: 220,
              easing: GLIDE_EASE,
              fill: "forwards",
            })
          );
        });
        for (const el of book ? [book] : []) {
          next.push(el.animate([{ opacity: 1 }, { opacity: 0, scale: "0.8" }], { duration: 160, easing: "ease-in", fill: "forwards" }));
        }
        if (origin && from && onScreen(from)) {
          next.push(
            flyer.animate(flyKeyframes(from, to).reverse(), {
              duration,
              delay: 80,
              easing: GLIDE_EASE,
              fill: "both",
            })
          );
        } else {
          restore();
          next.push(flyer.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 180, easing: "ease-in", fill: "forwards" }));
        }
        if (overlay) {
          next.push(
            overlay.animate([{ opacity: 1 }, { opacity: 0 }], { duration: duration * 0.85, easing: "ease-out", fill: "forwards" })
          );
        }
        for (const el of fading) {
          next.push(el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, easing: "ease-out", fill: "forwards" }));
        }
        anims = next;
      }
      Promise.all(anims.map((a) => a.finished)).then(finish, finish);
    };

    return () => {
      closeRef.current = null;
      restore();
      for (const a of anims) a.cancel();
    };
  }, []);

  return (
    <div ref={cardRef} className="ot-lb-card">
      <span className="ot-lb-card-bg" data-ot-fade="" aria-hidden="true" />
      <DialogPrimitive.Close asChild>
        <button type="button" className="ot-lb-close" aria-label="Close" data-ot-fade="">
          <X className="size-5" aria-hidden="true" />
        </button>
      </DialogPrimitive.Close>
      <div className="ot-lb-head" data-ot-fade="">
        <p className="ot-lb-kicker">From the tree</p>
        <DialogPrimitive.Title className="ot-lb-title">{set.name}</DialogPrimitive.Title>
      </div>
      <ul className="ot-lb-nails" aria-label={`${set.name}, five nails`}>
        {FINGERS.map((f) => (
          <li
            key={f}
            ref={f === finger ? flyerRef : undefined}
            className="ot-lb-nail"
            data-ot-fan={f === finger ? undefined : ""}
            data-picked={f === finger ? "" : undefined}
          >
            <Image src={set.nails[f]} alt="" width={140} height={252} unoptimized draggable={false} />
          </li>
        ))}
      </ul>
      <Link href={bookingHrefForSet(set.id)} className="ot-lb-book" data-ot-pop="">
        Book this set <span aria-hidden="true">&rarr;</span>
      </Link>
    </div>
  );
}
