import { cn } from "@/lib/utils";

type StatCardProps = {
  label: string;
  value: string;
  hint?: string;
  accent?: "primary" | "accent" | "muted";
  className?: string;
};

export function StatCard({
  label,
  value,
  hint,
  accent = "primary",
  className,
}: StatCardProps) {
  const accentClass =
    accent === "accent"
      ? "text-accent"
      : accent === "muted"
        ? "text-muted-foreground"
        : "text-primary";

  return (
    <article
      className={cn(
        "rounded-2xl border border-border bg-card p-5 shadow-xs",
        className
      )}
    >
      <p className="text-muted-foreground text-xs font-medium uppercase tracking-widest">
        {label}
      </p>
      <p className={cn("font-serif mt-2 text-3xl md:text-4xl", accentClass)}>
        {value}
      </p>
      {hint ? (
        <p className="text-muted-foreground mt-2 text-xs leading-relaxed">
          {hint}
        </p>
      ) : null}
    </article>
  );
}
