"use client";

import { useLayoutEffect, useRef, type RefObject } from "react";
import Image from "next/image";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";

import "@/styles/gallery.css";

import {
  FLIP_EASE,
  cornerRadius,
  isPhone,
  morphKeyframes,
  onScreen,
  prefersReducedMotion,
} from "@/components/motion/flip";
import type { PortfolioImage } from "@/lib/portfolio";

type PortfolioLightboxProps = {
  images: PortfolioImage[];
  /** Index into `images` of the open photo, or null when closed. */
  index: number | null;
  onIndexChange: (index: number | null) => void;
  /**
   * The on-page photo frame for `images[index]`. When it is on screen the
   * lightbox photo grows out of it on open and shrinks back into it on close.
   */
  originFor?: (index: number) => HTMLElement | null;
};

/**
 * Full-screen preview of one photo, shared by the gallery grid and the Home
 * featured band. Previous/next arrows were removed on request: fast clicks
 * showed the new caption before the large photo had loaded.
 *
 * Motion (skipped under prefers-reduced-motion): the photo morphs from its
 * thumbnail (FLIP with a clip-path crop, see motion/flip.ts) while the backdrop
 * fades; closing reverses it, or fades out if the thumbnail has scrolled away.
 * Escape, the close button and a backdrop click all run the close motion
 * first and then close; Radix keeps focus trapped until then and returns
 * focus to the thumbnail's button afterwards.
 */
export function PortfolioLightbox({
  images,
  index,
  onIndexChange,
  originFor,
}: PortfolioLightboxProps) {
  const activeImage = index === null ? null : (images[index] ?? null);
  const overlayRef = useRef<HTMLDivElement>(null);
  /** Set by the open stage: runs the close motion, then closes. */
  const closeRef = useRef<(() => void) | null>(null);
  /** The thumbnail button that opened the lightbox, to refocus on close. */
  const returnFocusRef = useRef<HTMLElement | null>(null);

  function requestClose() {
    if (closeRef.current) closeRef.current();
    else onIndexChange(null);
  }

  return (
    <DialogPrimitive.Root
      open={activeImage != null}
      onOpenChange={(open) => !open && requestClose()}
    >
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay ref={overlayRef} className="gal-lb-overlay" />
        <DialogPrimitive.Content
          className="gal-lb"
          onCloseAutoFocus={(event) => {
            // There is no Radix trigger, so hand focus back to the thumbnail.
            const target = returnFocusRef.current;
            returnFocusRef.current = null;
            if (target?.isConnected) {
              event.preventDefault();
              target.focus({ preventScroll: true });
            }
          }}
        >
          <DialogPrimitive.Title className="sr-only">
            {activeImage ? `Portfolio ${activeImage.title}` : "Portfolio image"}
          </DialogPrimitive.Title>
          <DialogPrimitive.Description className="sr-only">
            View and navigate NailsByGabs portfolio images.
          </DialogPrimitive.Description>
          {activeImage && index !== null && (
            <LightboxStage
              key={activeImage.src}
              image={activeImage}
              getOrigin={() => originFor?.(index) ?? null}
              overlayRef={overlayRef}
              closeRef={closeRef}
              returnFocusRef={returnFocusRef}
              onClosed={() => onIndexChange(null)}
            />
          )}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

type StageProps = {
  image: PortfolioImage;
  getOrigin: () => HTMLElement | null;
  overlayRef: RefObject<HTMLDivElement | null>;
  closeRef: RefObject<(() => void) | null>;
  returnFocusRef: RefObject<HTMLElement | null>;
  onClosed: () => void;
};

/** The photo, close button and caption. Mounts once per opened photo. */
function LightboxStage(props: StageProps) {
  const { image } = props;
  const frameRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const captionRef = useRef<HTMLDivElement>(null);
  // Latest props for the mount-only effect below.
  const latest = useRef(props);
  useLayoutEffect(() => {
    latest.current = props;
  });

  useLayoutEffect(() => {
    const { getOrigin, overlayRef, closeRef, returnFocusRef } = latest.current;
    // Radix moves focus into the dialog in a later effect, so this is still
    // the thumbnail button (or the link that was used).
    if (document.activeElement instanceof HTMLElement && document.activeElement !== document.body) {
      returnFocusRef.current = document.activeElement;
    }
    const frame = frameRef.current;
    if (!frame) return;
    const overlay = overlayRef.current;
    const extras = [closeButtonRef.current, captionRef.current].filter(
      (el): el is HTMLButtonElement | HTMLDivElement => el != null
    );
    const origin = getOrigin();
    let hidden: HTMLElement | null = null;
    let closing = false;
    let anims: Animation[] = [];

    // The thumbnail's already-loaded file sits under the large photo, so the
    // morph never shows an empty frame while the full size loads.
    const thumbSrc = origin?.querySelector("img")?.currentSrc;
    if (thumbSrc) frame.style.backgroundImage = `url("${thumbSrc}")`;

    const restore = () => {
      if (hidden) hidden.style.visibility = "";
      hidden = null;
    };

    if (!prefersReducedMotion()) {
      const phone = isPhone();
      const duration = phone ? 440 : 580;
      // Read both rects before starting anything.
      const to = frame.getBoundingClientRect();
      const from = origin?.getBoundingClientRect();
      if (origin && from && onScreen(from)) {
        const keyframes = morphKeyframes(from, to, cornerRadius(origin), cornerRadius(frame));
        anims.push(frame.animate(keyframes, { duration, easing: FLIP_EASE }));
        origin.style.visibility = "hidden";
        hidden = origin;
      } else {
        anims.push(
          frame.animate([{ opacity: 0, scale: "0.94" }, { opacity: 1, scale: "1" }], {
            duration: duration * 0.7,
            easing: FLIP_EASE,
          })
        );
      }
      if (overlay) {
        anims.push(
          overlay.animate([{ opacity: 0 }, { opacity: 1 }], {
            duration: phone ? 260 : 340,
            easing: "ease-out",
          })
        );
      }
      for (const el of extras) {
        anims.push(
          el.animate([{ opacity: 0, translate: "0 8px" }, { opacity: 1, translate: "0 0" }], {
            duration: 280,
            delay: duration * 0.45,
            easing: FLIP_EASE,
            fill: "backwards",
          })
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

      const opening = anims.some((a) => a.playState === "running");
      if (opening) {
        // Still growing: play the open motion backwards from where it is.
        for (const a of anims) {
          a.effect?.updateTiming({ fill: "both" });
          a.reverse();
        }
      } else {
        const phone = isPhone();
        const duration = phone ? 360 : 460;
        const to = frame.getBoundingClientRect();
        const from = origin?.isConnected ? origin.getBoundingClientRect() : null;
        const next: Animation[] = [];
        if (origin && from && onScreen(from)) {
          const keyframes = morphKeyframes(from, to, cornerRadius(origin), cornerRadius(frame));
          next.push(
            frame.animate(keyframes.reverse(), { duration, easing: FLIP_EASE, fill: "forwards" })
          );
        } else {
          restore();
          next.push(
            frame.animate([{ opacity: 1, scale: "1" }, { opacity: 0, scale: "0.96" }], {
              duration: 220,
              easing: "ease-in",
              fill: "forwards",
            })
          );
        }
        if (overlay) {
          next.push(
            overlay.animate([{ opacity: 1 }, { opacity: 0 }], {
              duration: duration * 0.85,
              easing: "ease-out",
              fill: "forwards",
            })
          );
        }
        for (const el of extras) {
          next.push(
            el.animate([{ opacity: 1 }, { opacity: 0 }], {
              duration: 140,
              easing: "ease-out",
              fill: "forwards",
            })
          );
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
    <>
      <div
        ref={frameRef}
        className="gal-lb-frame"
        style={{ backgroundPosition: image.focal }}
      >
        <Image
          src={image.src}
          alt={`NailsByGabs ${image.title}`}
          fill
          sizes="(min-width: 768px) 55vw, 100vw"
          className="object-cover"
          style={{ objectPosition: image.focal }}
          priority
        />
        <DialogPrimitive.Close asChild>
          <button
            ref={closeButtonRef}
            type="button"
            className="gal-lb-close"
            aria-label="Close preview"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </DialogPrimitive.Close>
      </div>
      <div ref={captionRef} className="gal-lb-caption">
        <p className="gal-lb-title font-serif">{image.title}</p>
        <p className="gal-lb-tags">
          {image.tags.length > 0 ? image.tags.join(" • ") : "NailsByGabs set"}
        </p>
      </div>
    </>
  );
}
