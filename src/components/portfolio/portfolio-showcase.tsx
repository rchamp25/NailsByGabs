"use client";

import { useLayoutEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";

import {
  FLIP_EASE,
  glideKeyframes,
  isPhone,
  onScreen,
  prefersReducedMotion,
} from "@/components/motion/flip";
import { PortfolioLightbox } from "@/components/portfolio/portfolio-lightbox";
import {
  PORTFOLIO_TAGS,
  type PortfolioImage,
  type PortfolioTag,
} from "@/lib/portfolio";

const GLIDE_ID = "gal-glide";

/** Every tile's on-screen box, keyed by photo src. Reads only. */
function measureTiles(grid: HTMLElement): Map<string, DOMRect> {
  const rects = new Map<string, DOMRect>();
  for (const tile of grid.querySelectorAll<HTMLElement>(".gal-tile[data-flip-key]")) {
    rects.set(tile.dataset.flipKey!, tile.getBoundingClientRect());
  }
  return rects;
}

/**
 * The /gallery grid: style filter chips (only styles that have photos, with
 * counts), every photo at its natural 3:4 shape, and the shared lightbox.
 * Styled by src/styles/gallery.css for a light band.
 *
 * Motion: each tile (li) is a data-reveal="up" host for the site-wide reveal
 * engine, which also reveals tiles that newly enter after a filter change.
 * On a filter change, tiles that stay glide from their old spot to the new one
 * (FLIP on the inner .gal-tile button, so it never fights the engine's
 * animation on the li); leaving tiles are simply removed.
 */
export function PortfolioShowcase({ images }: { images: PortfolioImage[] }) {
  const [activeTag, setActiveTag] = useState<PortfolioTag>("All");
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [statusMessage, setStatusMessage] = useState("");
  const gridRef = useRef<HTMLUListElement>(null);
  /** Tile boxes from just before a filter change, for the glide. */
  const before = useRef<Map<string, DOMRect> | null>(null);

  const counts = useMemo(() => {
    const byTag = new Map<PortfolioTag, number>([["All", images.length]]);
    for (const image of images) {
      for (const tag of image.tags) byTag.set(tag, (byTag.get(tag) ?? 0) + 1);
    }
    return byTag;
  }, [images]);

  const tags = PORTFOLIO_TAGS.filter((tag) => (counts.get(tag) ?? 0) > 0);

  const filtered = useMemo(
    () =>
      activeTag === "All"
        ? images
        : images.filter((item) => item.tags.includes(activeTag)),
    [activeTag, images]
  );
  // A 2x2 lead photo only when there are enough photos around it.
  const lead = filtered.length > 4;

  // Filter glide (FLIP): `before` was measured in selectTag; now measure the
  // new layout and animate each staying tile back from its old box.
  useLayoutEffect(() => {
    const first = before.current;
    before.current = null;
    const grid = gridRef.current;
    if (!first || !grid) return;

    const tiles = Array.from(grid.querySelectorAll<HTMLElement>(".gal-tile[data-flip-key]"));
    // Writes: drop any glide still running, so the reads below see the real layout.
    for (const tile of tiles) {
      for (const a of tile.getAnimations()) if (a.id === GLIDE_ID) a.cancel();
    }
    // Reads: one layout for the whole grid.
    const last = tiles.map((tile) => tile.getBoundingClientRect());
    const viewport = window.innerHeight;
    // Writes: start every glide.
    const duration = isPhone() ? 420 : 580;
    tiles.forEach((tile, i) => {
      const from = first.get(tile.dataset.flipKey!);
      const to = last[i];
      // New tiles belong to the reveal engine; off-screen moves need no motion.
      if (!from || !(onScreen(from) || onScreen(to))) return;
      // A tile coming from far off screen would streak across; shorten the trip.
      let start = from;
      if (Math.abs(from.top - to.top) > viewport) {
        const offset = from.top > to.top ? viewport * 0.35 : -viewport * 0.35;
        start = new DOMRect(to.left, to.top + offset, to.width, to.height);
      }
      const keyframes = glideKeyframes(start, to);
      if (!keyframes) return;
      tile.animate(keyframes, { id: GLIDE_ID, duration, easing: FLIP_EASE });
    });
  }, [filtered]);

  function selectTag(tag: PortfolioTag) {
    // Clicking the active filter again clears it; "All" is a no-op.
    if (tag === "All" && activeTag === "All") return;
    const nextTag = tag === activeTag ? "All" : tag;
    if (gridRef.current && !prefersReducedMotion()) {
      // First: where every tile is right now (mid-glide included).
      before.current = measureTiles(gridRef.current);
    }
    setActiveTag(nextTag);
    setActiveIndex(null);
    const count = counts.get(nextTag) ?? 0;
    const noun = count === 1 ? "photo" : "photos";
    setStatusMessage(
      nextTag === "All" ? `Showing ${count} ${noun}` : `Showing ${count} ${noun} in ${nextTag}`
    );
  }

  function originFor(index: number): HTMLElement | null {
    const src = filtered[index]?.src;
    if (!src || !gridRef.current) return null;
    return gridRef.current.querySelector<HTMLElement>(
      `.gal-tile[data-flip-key="${CSS.escape(src)}"] .gal-frame`
    );
  }

  return (
    <div className="gal-showcase">
      {tags.length > 2 && (
        <div className="gal-chips" role="group" aria-label="Filter by style">
          {tags.map((tag) => (
            <button
              key={tag}
              type="button"
              className="gal-chip"
              aria-pressed={activeTag === tag}
              onClick={() => selectTag(tag)}
            >
              {tag}
              <span className="gal-chip-count" aria-hidden="true">
                {counts.get(tag)}
              </span>
            </button>
          ))}
        </div>
      )}

      <p className="sr-only" aria-live="polite" aria-atomic="true">
        {statusMessage}
      </p>

      <ul ref={gridRef} className="gal-grid">
        {filtered.map((image, index) => (
          <li
            key={image.src}
            data-reveal="up"
            className={lead && index === 0 ? "gal-lead" : undefined}
          >
            <button
              type="button"
              className="gal-tile"
              data-flip-key={image.src}
              aria-label={`View ${image.title} full screen`}
              onClick={() => setActiveIndex(index)}
            >
              <span className="gal-frame">
                <Image
                  src={image.src}
                  alt={`NailsByGabs ${image.title}`}
                  fill
                  sizes={
                    lead && index === 0
                      ? "(min-width: 1600px) 33vw, (min-width: 1024px) 50vw, (min-width: 768px) 66vw, 100vw"
                      : "(min-width: 1600px) 17vw, (min-width: 1024px) 25vw, (min-width: 768px) 33vw, 50vw"
                  }
                  className="object-cover"
                  style={{ objectPosition: image.focal }}
                  priority={index < 4}
                />
              </span>
              <span className="gal-caption" aria-hidden="true">
                {image.title}
              </span>
            </button>
          </li>
        ))}
      </ul>

      <PortfolioLightbox
        images={filtered}
        index={activeIndex}
        onIndexChange={setActiveIndex}
        originFor={originFor}
      />
    </div>
  );
}
