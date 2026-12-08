import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

/** Small grey heading above a group of settings. */
export function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <h3 className="px-1 pb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
      {children}
    </h3>
  );
}

/** White rounded card that groups rows, separated by hairlines. */
export function SettingsCard({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <div
      className={cn(
        "divide-y divide-border/70 overflow-hidden rounded-2xl bg-background shadow-[0_1px_2px_rgb(0_0_0/0.04)] ring-1 ring-black/5",
        className,
      )}
    >
      {children}
    </div>
  );
}

/** Round icon badge tinted with the theme colour. */
export function IconBadge({ children, tone = "primary" }: { children: React.ReactNode; tone?: "primary" | "danger" }) {
  return (
    <span
      className={cn(
        "flex size-9 shrink-0 items-center justify-center rounded-full",
        tone === "primary" ? "bg-primary/10 text-primary" : "bg-destructive/10 text-destructive",
      )}
    >
      {children}
    </span>
  );
}

/** Classes for a tappable row (link or button) inside a SettingsCard. */
export const rowClass =
  "flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left text-base outline-none transition-colors hover:bg-muted/60 focus-visible:bg-muted active:bg-muted";

export function RowChevron() {
  return <ChevronRight className="size-5 shrink-0 text-muted-foreground/60" aria-hidden />;
}

/** Initial in a tinted circle, e.g. "A" for Abdus. */
export function Avatar({ name, size = "md" }: { name: string; size?: "md" | "lg" }) {
  const initial = name.trim().charAt(0).toUpperCase() || "?";
  return (
    <span
      aria-hidden
      className={cn(
        "flex shrink-0 items-center justify-center rounded-full bg-primary/10 font-semibold text-primary",
        size === "lg" ? "size-12 text-xl" : "size-9 text-base",
      )}
    >
      {initial}
    </span>
  );
}
