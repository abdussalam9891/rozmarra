import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

/** Eyebrow above a group of rows. */
export function SectionLabel({ id, children }: { id?: string; children: React.ReactNode }) {
  return (
    <h3 id={id} className="eyebrow px-1 pb-2.5">
      {children}
    </h3>
  );
}

/** iOS-style inset group: surface on paper, 18px radius, hairlines between rows, no border or shadow. */
export function SettingsCard({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <div className={cn("divide-y divide-line overflow-hidden rounded-[18px] bg-surface", className)}>
      {children}
    </div>
  );
}

/** Leading icon of a row: quiet, in a small --sunk circle. */
export function IconBadge({ children }: { children: React.ReactNode }) {
  return (
    <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-sunk text-ink-2 [&_svg]:size-[18px]">
      {children}
    </span>
  );
}

/** Classes for a tappable row (link or button) inside a SettingsCard: 52px tall. */
export const rowClass =
  "flex min-h-[52px] w-full items-center gap-3 px-4 py-2 text-left text-[15px] outline-none transition-colors duration-[var(--dur-press)] focus-visible:bg-brand-soft active:bg-sunk/60";

export function RowChevron() {
  return <ChevronRight className="size-[18px] shrink-0 text-ink-3" aria-hidden />;
}

/** Initial in a --sunk circle, e.g. "A" for Abdus. */
export function Avatar({ name, size = "md" }: { name: string; size?: "md" | "lg" }) {
  const initial = name.trim().charAt(0).toUpperCase() || "?";
  return (
    <span
      aria-hidden
      className={cn(
        "flex shrink-0 items-center justify-center rounded-full bg-sunk font-semibold text-ink-2",
        size === "lg" ? "font-display size-14 text-[28px] font-normal text-ink" : "size-9 text-[15px]",
      )}
    >
      {initial}
    </span>
  );
}
