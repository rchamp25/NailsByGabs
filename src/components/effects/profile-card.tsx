import Image from "next/image";

import { cn } from "@/lib/utils";

type ProfileCardProps = {
  name: string;
  subtitle: string;
  imageSrc: string;
  imageAlt: string;
  /** CSS object-position for the crop, e.g. to keep a face in frame. */
  imagePosition?: string;
  /**
   * next/image `sizes`. With object-cover the photo must also cover the card's
   * height, so for a landscape photo in a taller card this is wider than the
   * card itself (otherwise the browser downloads too small a file and it blurs).
   */
  sizes?: string;
  /** next/image quality (1-100); the default 75 is fine for thumbnails. */
  quality?: number;
  /** Extra classes for the outer portrait frame. */
  className?: string;
};

export function ProfileCard({
  name,
  subtitle,
  imageSrc,
  imageAlt,
  imagePosition = "50% 50%",
  sizes = "(max-width: 1024px) 100vw, 480px",
  quality,
  className,
}: ProfileCardProps) {
  return (
    <figure
      data-reveal="up"
      className={cn(
        "profile-card overflow-hidden rounded-3xl border border-border bg-card",
        className
      )}
    >
      <div className="relative aspect-[4/3] w-full overflow-hidden">
        <Image
          src={imageSrc}
          alt={imageAlt}
          fill
          sizes={sizes}
          quality={quality}
          className="object-cover"
          style={{ objectPosition: imagePosition }}
          priority
        />
      </div>
      <figcaption className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-border bg-card px-5 py-3.5 text-sm">
        <strong className="font-serif text-xl font-semibold text-foreground">
          {name}
        </strong>
        <span className="text-muted-foreground">{subtitle}</span>
      </figcaption>
    </figure>
  );
}
