"use client";

import Image from "next/image";
import { useRef, useState } from "react";

import { PortfolioLightbox } from "@/components/portfolio/portfolio-lightbox";
import type { PortfolioImage } from "@/lib/portfolio";

/**
 * The home page's featured photos: one large set and four smaller ones, each
 * opening the shared lightbox (the photo grows out of its tile). The page
 * passes the owner's carousel picks (featured on /photos), already trimmed to
 * five. Every portfolio photo is a 1500x2000 WebP made without enlargement, so
 * none are low resolution. Each tile is a data-reveal="up" host, so its frame,
 * photo and caption rise in together.
 */
export function FeaturedWork({ images }: { images: PortfolioImage[] }) {
  const [index, setIndex] = useState<number | null>(null);
  const frames = useRef<(HTMLSpanElement | null)[]>([]);
  if (images.length === 0) return null;

  return (
    <>
      <div className="home-featured-grid">
        {images.map((image, position) => (
          <button
            key={image.src}
            type="button"
            className="home-featured-tile"
            data-reveal="up"
            aria-label={`View ${image.title} full screen`}
            onClick={() => setIndex(position)}
          >
            <span
              className="home-featured-frame"
              ref={(node) => {
                frames.current[position] = node;
              }}
            >
              <Image
                src={image.src}
                alt={`NailsByGabs ${image.title}`}
                fill
                sizes={
                  position === 0
                    ? "(min-width: 1024px) 50vw, 100vw"
                    : "(min-width: 1024px) 25vw, 50vw"
                }
                className="object-cover"
                style={{ objectPosition: image.focal }}
              />
            </span>
            <span className="home-featured-caption" aria-hidden="true">
              {image.title}
            </span>
          </button>
        ))}
      </div>
      <PortfolioLightbox
        images={images}
        index={index}
        onIndexChange={setIndex}
        originFor={(i) => frames.current[i] ?? null}
      />
    </>
  );
}
