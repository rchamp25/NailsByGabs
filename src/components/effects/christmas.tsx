import type { CSSProperties } from "react";

/**
 * Christmas theme decoration, rendered by the root layout only while the
 * christmas theme is active. Two layers, both behind the page:
 *
 * - ChristmasScene: a pink decorated tree (public/effects/christmas-tree.svg, whose
 *   lights twinkle inside the SVG) between two pink snowy pines (christmas-pine.svg)
 *   on a full-width snowy ground (christmas-ground.svg), with a reindeer
 *   (christmas-reindeer.svg, whose red nose glows inside the SVG) on each side of
 *   the decorated tree. Phones get the decorated tree and one reindeer. Laid out
 *   like ThanksgivingScene.
 * - ChristmasSnow: flakes falling over the whole window.
 *
 * Pure markup animated by CSS in globals.css (.christmas-*), so it never
 * triggers React renders. The snow is hidden for prefers-reduced-motion.
 */

export function ChristmasScene() {
  return (
    <div className="christmas-scene" aria-hidden>
      {/* The pines stand behind the hills, and the decorated tree stands in front. */}
      <div className="christmas-art">
        <div className="christmas-tree christmas-spot-left" />
        <div className="christmas-tree christmas-spot-right" />
        <div className="christmas-ground" />
        <div className="christmas-tree christmas-spot-main" />
        {/* In front of everything, one on each side of the decorated tree, facing it. */}
        <div className="christmas-reindeer christmas-deer-left" />
        <div className="christmas-reindeer christmas-deer-right" />
      </div>
    </div>
  );
}

type Flake = {
  /** Across the window, as a percentage. */
  left: number;
  size: number;
  /** Seconds for one fall from the top of the window to the bottom. */
  duration: number;
  /** Seconds. Negative, so the flake is already partway down on load. */
  delay: number;
  /** Side-to-side travel in px, each way. */
  sway: number;
  opacity: number;
  shape: "flake" | "dot";
  /** Phones show only these, so the page isn't crowded. */
  phone: boolean;
};

const FLAKES: Flake[] = [
  { left: 3, size: 16, duration: 17, delay: -2, sway: 18, opacity: 0.8, shape: "flake", phone: true },
  { left: 8, size: 7, duration: 13, delay: -9, sway: 10, opacity: 0.6, shape: "dot", phone: false },
  { left: 13, size: 12, duration: 19, delay: -14, sway: 22, opacity: 0.7, shape: "flake", phone: false },
  { left: 18, size: 8, duration: 15, delay: -5, sway: 12, opacity: 0.65, shape: "dot", phone: true },
  { left: 23, size: 18, duration: 21, delay: -11, sway: 26, opacity: 0.75, shape: "flake", phone: false },
  { left: 28, size: 6, duration: 12, delay: -3, sway: 8, opacity: 0.55, shape: "dot", phone: false },
  { left: 33, size: 14, duration: 18, delay: -16, sway: 20, opacity: 0.8, shape: "flake", phone: true },
  { left: 38, size: 9, duration: 14, delay: -7, sway: 14, opacity: 0.6, shape: "dot", phone: false },
  { left: 43, size: 11, duration: 20, delay: -1, sway: 18, opacity: 0.7, shape: "flake", phone: false },
  { left: 48, size: 7, duration: 13, delay: -12, sway: 10, opacity: 0.6, shape: "dot", phone: true },
  { left: 53, size: 17, duration: 22, delay: -8, sway: 24, opacity: 0.75, shape: "flake", phone: false },
  { left: 58, size: 8, duration: 15, delay: -15, sway: 12, opacity: 0.6, shape: "dot", phone: false },
  { left: 63, size: 13, duration: 18, delay: -4, sway: 20, opacity: 0.8, shape: "flake", phone: true },
  { left: 68, size: 6, duration: 12, delay: -10, sway: 8, opacity: 0.55, shape: "dot", phone: false },
  { left: 73, size: 15, duration: 20, delay: -18, sway: 22, opacity: 0.7, shape: "flake", phone: false },
  { left: 78, size: 9, duration: 14, delay: -6, sway: 14, opacity: 0.65, shape: "dot", phone: true },
  { left: 83, size: 12, duration: 19, delay: -13, sway: 18, opacity: 0.75, shape: "flake", phone: false },
  { left: 88, size: 7, duration: 13, delay: -2, sway: 10, opacity: 0.6, shape: "dot", phone: false },
  { left: 93, size: 16, duration: 21, delay: -9, sway: 24, opacity: 0.8, shape: "flake", phone: true },
  { left: 97, size: 8, duration: 15, delay: -17, sway: 12, opacity: 0.6, shape: "dot", phone: false },
];

function flakeStyle(flake: Flake): CSSProperties {
  return {
    "--flake-left": `${flake.left}%`,
    "--flake-size": `${flake.size}px`,
    "--flake-duration": `${flake.duration}s`,
    "--flake-delay": `${flake.delay}s`,
    "--flake-sway": `${flake.sway}px`,
    "--flake-opacity": flake.opacity,
  } as CSSProperties;
}

export function ChristmasSnow() {
  return (
    <div className="christmas-snow" aria-hidden>
      <svg width="0" height="0" className="absolute">
        <defs>
          {/* Six arms with a small V near each tip. */}
          <symbol id="xmas-flake" viewBox="-12 -12 24 24">
            <g stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" fill="none">
              {[0, 60, 120].map((angle) => (
                <path key={angle} transform={`rotate(${angle})`} d="M0-10V10M-3-8 0-5 3-8M-3 8 0 5 3 8" />
              ))}
            </g>
          </symbol>
          <symbol id="xmas-dot" viewBox="-12 -12 24 24">
            <circle r="10" fill="currentColor" />
          </symbol>
        </defs>
      </svg>
      {FLAKES.map((flake) => (
        <span
          key={flake.left}
          className={flake.phone ? "christmas-flake" : "christmas-flake christmas-flake-wide"}
          style={flakeStyle(flake)}
        >
          <svg>
            <use href={`#xmas-${flake.shape}`} />
          </svg>
        </span>
      ))}
    </div>
  );
}
