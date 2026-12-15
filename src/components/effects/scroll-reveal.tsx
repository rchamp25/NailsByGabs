import { cn } from "@/lib/utils";

type ScrollRevealProps = {
  children: React.ReactNode;
  className?: string;
};

/**
 * Rises its children into view once, using the site-wide reveal engine
 * (src/components/motion/motion-script.tsx). Kept for existing callers; new
 * code can put data-reveal on any element directly.
 */
export function ScrollReveal({ children, className }: ScrollRevealProps) {
  return (
    <div data-reveal="up" className={cn("scroll-reveal", className)}>
      <div className="scroll-reveal-inner">{children}</div>
    </div>
  );
}
