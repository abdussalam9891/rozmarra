import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

/** Heading above a group of rows. Sentence case, like Android settings. */
export function SectionLabel({ id, children }: { id?: string; children: React.ReactNode }) {
  return (
    <h3 id={id} className="px-1 pb-1.5 text-sm font-semibold text-foreground/70">
      {children}
    </h3>
  );
}

/** White card that groups rows, separated by hairlines. One border, no shadow. */
export function SettingsCard({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <div
      className={cn(
        "divide-y divide-border/70 overflow-hidden rounded-xl border bg-background",
        className,
      )}
    >
      {children}
    </div>
  );
}

/** Leading icon of a row: plain and grey, no coloured circle. */
export function IconBadge({ children }: { children: React.ReactNode }) {
  return <span className="flex size-6 shrink-0 items-center justify-center text-muted-foreground">{children}</span>;
}

/** Classes for a tappable row (link or button) inside a SettingsCard. */
export const rowClass =
  "flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left text-base outline-none transition-colors hover:bg-muted/60 focus-visible:bg-muted active:bg-muted";

export function RowChevron() {
  return <ChevronRight className="size-5 shrink-0 text-muted-foreground/60" aria-hidden />;
}

/** Initial in a grey circle, e.g. "A" for Abdus. */
export function Avatar({ name, size = "md" }: { name: string; size?: "md" | "lg" }) {
  const initial = name.trim().charAt(0).toUpperCase() || "?";
  return (
    <span
      aria-hidden
      className={cn(
        "flex shrink-0 items-center justify-center rounded-full border bg-background font-semibold text-foreground/70",
        size === "lg" ? "size-12 text-xl" : "size-9 text-base",
      )}
    >
      {initial}
    </span>
  );
}
