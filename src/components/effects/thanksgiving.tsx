import type { CSSProperties } from "react";

/**
 * Thanksgiving theme decoration, rendered by the root layout only while the
 * thanksgiving theme is active: cartoon trees (public/effects/thanksgiving-tree.svg)
 * on a full-width ground with leaf piles (thanksgiving-ground.svg), behind the page.
 * Desktop has three trees and phones have one, placed by the .thanksgiving-spot-*
 * classes. The trees drop leaves in small gusts, with pauses between them.
 * Pure markup animated by CSS in globals.css (.thanksgiving-*), so it never
 * triggers React renders, and the leaves don't appear for prefers-reduced-motion.
 */

type LeafShape = "maple" | "oak" | "ovate";

/** "main" is the only tree on phones. "left" and "right" are desktop only. */
type TreeSpot = "left" | "main" | "right";

type Leaf = {
  spot: TreeSpot;
  shape: LeafShape;
  color: string;
  /** Where it lets go, as a percentage of its tree's box (inside the crown). */
  left: number;
  top: number;
  size: number;
  /** Seconds into the 60s loop. Close values make one gust. Each leaf lasts about 12s. */
  delay: number;
  path: "a" | "b" | "c";
  /** Sideways travel in px, out from under the tree. Negative is left, positive is right. */
  drift: number;
};

/** Where the fallen leaves land in their tree's box. */
const GROUND = 96;

const LEAVES: Leaf[] = [
  // First gust
  { spot: "main", shape: "maple", color: "#dc6a20", left: 22, top: 44, size: 30, delay: 0, path: "a", drift: -140 },
  { spot: "main", shape: "oak", color: "#e6a02c", left: 46, top: 50, size: 26, delay: 1.4, path: "b", drift: -110 },
  { spot: "right", shape: "maple", color: "#b5321f", left: 40, top: 46, size: 22, delay: 2.2, path: "c", drift: 120 },
  { spot: "left", shape: "ovate", color: "#ec8f27", left: 58, top: 44, size: 20, delay: 3.1, path: "b", drift: 70 },
  // Second gust
  { spot: "main", shape: "ovate", color: "#ec8f27", left: 14, top: 38, size: 28, delay: 20, path: "c", drift: -80 },
  { spot: "left", shape: "maple", color: "#bf4e1b", left: 34, top: 48, size: 22, delay: 20.9, path: "a", drift: 90 },
  { spot: "main", shape: "maple", color: "#bf4e1b", left: 60, top: 52, size: 32, delay: 21.7, path: "a", drift: 150 },
  { spot: "right", shape: "oak", color: "#dc6a20", left: 62, top: 50, size: 24, delay: 22.4, path: "b", drift: -100 },
  // Third gust
  { spot: "main", shape: "oak", color: "#dc6a20", left: 34, top: 48, size: 24, delay: 39, path: "b", drift: -120 },
  { spot: "right", shape: "maple", color: "#e6a02c", left: 30, top: 42, size: 24, delay: 40, path: "a", drift: 140 },
  { spot: "main", shape: "ovate", color: "#9c3a18", left: 72, top: 40, size: 22, delay: 41, path: "c", drift: 130 },
  { spot: "left", shape: "maple", color: "#e6a02c", left: 66, top: 46, size: 20, delay: 42.4, path: "a", drift: -60 },
];

const SPOTS: TreeSpot[] = ["left", "right", "main"];

function leafStyle(leaf: Leaf): CSSProperties {
  return {
    color: leaf.color,
    "--leaf-left": `${leaf.left}%`,
    "--leaf-top": `${leaf.top}%`,
    "--leaf-size": `${leaf.size}px`,
    "--leaf-delay": `${leaf.delay}s`,
    "--leaf-path": `leaf-flutter-${leaf.path}`,
    "--leaf-drift": `${leaf.drift}px`,
    "--leaf-fall-ratio": (GROUND - leaf.top) / 100,
  } as CSSProperties;
}

export function ThanksgivingScene() {
  return (
    <div className="thanksgiving-scene" aria-hidden>
      {/* The side trees stand behind the hills, and the main tree stands in front. */}
      <div className="thanksgiving-art">
        <div className="thanksgiving-tree thanksgiving-spot-left" />
        <div className="thanksgiving-tree thanksgiving-spot-right" />
        <div className="thanksgiving-ground" />
        <div className="thanksgiving-tree thanksgiving-spot-main" />
      </div>
      <svg width="0" height="0" className="absolute">
        <defs>
          <symbol id="tg-leaf-maple" viewBox="-13 -13 26 26">
            <path
              fill="currentColor"
              d="M0-12 2.2-7.2 5-8.6 4-3.6 9-5 7.6-1.4 12 .4 7.4 3.4 8.4 5.4 3 5 1 6.2 .9 11-.9 11-1 6.2-3 5-8.4 5.4-7.4 3.4-12 .4-7.6-1.4-9-5-4-3.6-5-8.6-2.2-7.2Z"
            />
          </symbol>
          <symbol id="tg-leaf-oak" viewBox="-13 -13 26 26">
            <path
              fill="currentColor"
              d="M0-12c2.6 0 3.6 2 3 4 2.2-1 4.4.4 3.8 2.8 1.8 0 2.8 2.2 1.4 3.8 1.2 1.4.2 3.6-1.8 3.6-.6 1.4-2.6 2.2-4.4 1.4l-.9 8.4h-2l-.9-8.4c-1.8.8-3.8 0-4.4-1.4-2 0-3-2.2-1.8-3.6-1.4-1.6-.4-3.8 1.4-3.8-.6-2.4 1.6-3.8 3.8-2.8-.6-2 .4-4 3-4Z"
            />
          </symbol>
          <symbol id="tg-leaf-ovate" viewBox="-13 -13 26 26">
            <path
              fill="currentColor"
              d="M0-12C7-8 8-2 6 3 4.5 7 2 9 .8 9.6L.8 12.5H-.8L-.8 9.6C-2 9-4.5 7-6 3-8-2-7-8 0-12Z"
            />
            <path stroke="#000" strokeOpacity=".22" strokeWidth=".9" fill="none" d="M0-8V9" />
          </symbol>
        </defs>
      </svg>
      {SPOTS.map((spot) => (
        <div key={spot} className={`thanksgiving-leaves thanksgiving-spot-${spot}`}>
          {LEAVES.filter((leaf) => leaf.spot === spot).map((leaf) => (
            <svg key={leaf.delay} className="thanksgiving-leaf" style={leafStyle(leaf)}>
              <use href={`#tg-leaf-${leaf.shape}`} />
            </svg>
          ))}
        </div>
      ))}
    </div>
  );
}
