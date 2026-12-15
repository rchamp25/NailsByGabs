import { cn } from "@/lib/utils";

/**
 * A slow, endless strip of words (e.g. service names) in italic serif.
 * CSS-only animation; reduced-motion users get a still, swipeable row instead.
 */
export function Ticker({
  items,
  label,
  className,
}: {
  items: readonly string[];
  /** What the strip lists, for screen readers, e.g. "Services". */
  label: string;
  className?: string;
}) {
  if (items.length === 0) return null;

  const group = (hidden: boolean) => (
    <div className="ticker-group" aria-hidden={hidden || undefined}>
      {items.map((item, index) => (
        <span key={`${item}-${index}`} className="ticker-item">
          {item}
          <span className="ticker-dot" aria-hidden="true" />
        </span>
      ))}
    </div>
  );

  return (
    <div className={cn("ticker", className)} role="group" aria-label={`${label}: ${items.join(", ")}`}>
      <div className="ticker-window" aria-hidden="true">
        <div className="ticker-track">
          {group(false)}
          {group(true)}
        </div>
      </div>
    </div>
  );
}
