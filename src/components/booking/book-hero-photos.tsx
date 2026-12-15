"use client";

import Image from "next/image";
import { useRef, useState } from "react";

import { PortfolioLightbox } from "@/components/portfolio/portfolio-lightbox";
import type { PortfolioImage } from "@/lib/portfolio";

/**
 * The two photos beside the signed-out booking hero. Each opens the shared
 * lightbox (the photo grows out of its frame), as on Home and the gallery.
 */
export function BookHeroPhotos({ photos }: { photos: PortfolioImage[] }) {
  const [index, setIndex] = useState<number | null>(null);
  const frames = useRef<(HTMLButtonElement | null)[]>([]);
  if (photos.length === 0) return null;

  return (
    <div className="book-hero-photos">
      {photos.map((photo, position) => (
        <button
          key={photo.src}
          type="button"
          className="book-photo"
          data-reveal="up"
          aria-label={`View ${photo.title} full screen`}
          onClick={() => setIndex(position)}
          ref={(node) => {
            frames.current[position] = node;
          }}
        >
          <Image
            src={photo.src}
            alt={photo.title}
            fill
            priority={position === 0}
            sizes="(min-width: 1320px) 330px, (min-width: 1024px) 25vw, 50vw"
            className="object-cover"
            style={{ objectPosition: photo.focal }}
          />
        </button>
      ))}
      <PortfolioLightbox
        images={photos}
        index={index}
        onIndexChange={setIndex}
        originFor={(i) => frames.current[i] ?? null}
      />
    </div>
  );
}
