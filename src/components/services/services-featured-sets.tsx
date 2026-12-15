"use client";

import Image from "next/image";
import { useRef, useState } from "react";

import { PortfolioLightbox } from "@/components/portfolio/portfolio-lightbox";
import type { PortfolioImage } from "@/lib/portfolio";

export type ServicesFeaturedSet = PortfolioImage & { alt: string };

/**
 * The two example sets under the services menu. Each photo opens the shared
 * lightbox (the photo grows out of its frame), as on Home and the gallery.
 */
export function ServicesFeaturedSets({ sets }: { sets: ServicesFeaturedSet[] }) {
  const [index, setIndex] = useState<number | null>(null);
  const frames = useRef<(HTMLSpanElement | null)[]>([]);

  return (
    <>
      {sets.map((set, position) => (
        <figure key={set.src} className="svc-featured-set" data-reveal="up">
          <button
            type="button"
            className="svc-featured-open"
            aria-label={`View ${set.title} full screen`}
            onClick={() => setIndex(position)}
          >
            <span
              className="svc-featured-frame"
              ref={(node) => {
                frames.current[position] = node;
              }}
            >
              <Image
                className="svc-featured-photo"
                src={set.src}
                alt={set.alt}
                width={1500}
                height={2000}
                sizes="(min-width: 1440px) 540px, (min-width: 768px) 46vw, 92vw"
                style={{ objectPosition: set.focal }}
              />
            </span>
          </button>
          <figcaption>{set.title}</figcaption>
        </figure>
      ))}
      <PortfolioLightbox
        images={sets}
        index={index}
        onIndexChange={setIndex}
        originFor={(i) => frames.current[i] ?? null}
      />
    </>
  );
}
