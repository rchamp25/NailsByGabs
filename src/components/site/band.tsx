import type { ComponentPropsWithoutRef, ReactNode } from "react";

import { cn } from "@/lib/utils";

/**
 * A full-width page section. Pages are built from alternating bands:
 * "light" (the theme background), "tint" (a soft wash of --secondary),
 * "blush" (a soft pink, used by Christmas between pine bands) and "dark" (a
 * deep band derived from --primary). Inside a dark
 * band the semantic tokens (--foreground, --muted-foreground, --card, --border…)
 * are re-mapped, so ordinary utilities like text-muted-foreground just work.
 * See docs/DESIGN_SYSTEM.md.
 */
export function Band({
  tone = "light",
  className,
  innerClassName,
  children,
  ...rest
}: {
  tone?: "light" | "tint" | "blush" | "dark";
  /** Classes for the content container (max width + side padding). */
  innerClassName?: string;
  children: ReactNode;
} & ComponentPropsWithoutRef<"section">) {
  return (
    <section className={cn("band", `band-${tone}`, className)} {...rest}>
      <div className={cn("band-inner", innerClassName)}>{children}</div>
    </section>
  );
}

/**
 * The standard section opening: small kicker, a large serif headline (wrap one
 * word in <em> to set it in italic red, or champagne on dark bands), at most
 * one short sentence, and an optional action. On desktop the sentence and
 * action sit to the right of the headline, magazine style.
 */
export function SectionIntro({
  kicker,
  title,
  lead,
  action,
  as: Heading = "h2",
  size = "lg",
  className,
}: {
  kicker?: string;
  title: ReactNode;
  /** One short sentence. No paragraphs (owner rule). */
  lead?: ReactNode;
  action?: ReactNode;
  as?: "h1" | "h2";
  size?: "lg" | "md";
  className?: string;
}) {
  return (
    <div className={cn("section-intro", className)}>
      <div>
        {kicker && <p className="kicker">{kicker}</p>}
        <Heading className={cn("display", size === "md" && "display-md")}>{title}</Heading>
      </div>
      {(lead || action) && (
        <div className="section-intro-aside">
          {lead && <p className="lead">{lead}</p>}
          {action}
        </div>
      )}
    </div>
  );
}
