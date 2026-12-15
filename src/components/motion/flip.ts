/**
 * Small FLIP helpers (First, Last, Invert, Play) on the Web Animations API.
 * Callers read every rect first, then start every animation, so a whole grid
 * costs one layout. Only transform-type properties (translate, scale),
 * opacity and clip-path are animated.
 *
 * Used by the gallery filter glide (portfolio-showcase.tsx) and the photo to
 * lightbox morph (portfolio-lightbox.tsx).
 */

export const FLIP_EASE = "cubic-bezier(.16,1,.3,1)";

/** An even slide (ease-in-out): the slot machine's Spin button glide. */
export const GLIDE_EASE = "cubic-bezier(.55,0,.25,1)";

/** A soft overshoot: the slot machine's "Book this set" zoom. */
export const POP_EASE = "cubic-bezier(.34,1.45,.5,1)";

export function prefersReducedMotion(): boolean {
  return (
    typeof window === "undefined" ||
    typeof Element.prototype.animate !== "function" ||
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

export function isPhone(): boolean {
  return window.matchMedia("(max-width: 767px)").matches;
}

/** True when any part of the rect is inside the viewport (plus a margin). */
export function onScreen(rect: DOMRect, margin = 0): boolean {
  return (
    rect.width > 0 &&
    rect.bottom > -margin &&
    rect.top < window.innerHeight + margin &&
    rect.right > -margin &&
    rect.left < window.innerWidth + margin
  );
}

/**
 * Keyframes that move an element from where `first` was to where it now is
 * (`last`), as translate + scale from its top-left corner.
 * Returns null when it barely moved.
 */
export function glideKeyframes(first: DOMRect, last: DOMRect): Keyframe[] | null {
  if (last.width === 0 || last.height === 0) return null;
  const dx = first.left - last.left;
  const dy = first.top - last.top;
  const sx = first.width / last.width;
  const sy = first.height / last.height;
  if (Math.abs(dx) < 1 && Math.abs(dy) < 1 && Math.abs(sx - 1) < 0.01 && Math.abs(sy - 1) < 0.01) {
    return null;
  }
  return [
    { transformOrigin: "0 0", translate: `${dx}px ${dy}px`, scale: `${sx} ${sy}` },
    { transformOrigin: "0 0", translate: "0px 0px", scale: "1 1" },
  ];
}

/**
 * Keyframes that grow a photo frame from a thumbnail rect (`from`) to its own
 * laid-out rect (`to`) without stretching the photo when the two shapes
 * differ: the frame scales uniformly until it covers the thumbnail, centred on
 * it, and a clip-path crops it to the thumbnail's exact box and corner radius.
 */
export function morphKeyframes(
  from: DOMRect,
  to: DOMRect,
  fromRadius: number,
  toRadius: number
): Keyframe[] {
  const s = Math.max(from.width / to.width, from.height / to.height);
  const w = to.width * s;
  const h = to.height * s;
  const tx = from.left + from.width / 2 - w / 2 - to.left;
  const ty = from.top + from.height / 2 - h / 2 - to.top;
  // Insets are in the frame's own (unscaled) pixels.
  const ix = Math.max(0, (w - from.width) / 2 / s);
  const iy = Math.max(0, (h - from.height) / 2 / s);
  return [
    {
      transformOrigin: "0 0",
      translate: `${tx}px ${ty}px`,
      scale: `${s}`,
      clipPath: `inset(${iy}px ${ix}px round ${fromRadius / s}px)`,
    },
    {
      transformOrigin: "0 0",
      translate: "0px 0px",
      scale: "1",
      clipPath: `inset(0px 0px round ${toRadius}px)`,
    },
  ];
}

/** The top-left corner radius of an element, in px. */
export function cornerRadius(el: Element): number {
  return parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0;
}
