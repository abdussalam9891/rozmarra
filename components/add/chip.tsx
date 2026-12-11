import { cn } from "@/lib/utils";

type Props = React.ComponentProps<"button"> & { selected?: boolean };

/**
 * Quiet meta pill (date, payment mode, note): 36px to look secondary, inside
 * a 48px-tall button so it still meets the thumb target.
 */
export function Chip({ selected, className, children, ...props }: Props) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={cn("group flex h-12 min-w-12 shrink-0 items-center outline-none", className)}
      {...props}
    >
      <span
        className={cn(
          "flex h-9 min-w-12 items-center justify-center gap-1.5 rounded-full px-3.5 text-[13px] whitespace-nowrap transition-colors duration-[var(--dur-state)] group-focus-visible:ring-2 group-focus-visible:ring-ring",
          selected
            ? "bg-surface font-semibold text-ink ring-1 ring-[rgba(20,32,26,0.14)]"
            : "bg-sunk font-medium text-ink-2",
        )}
      >
        {children}
      </span>
    </button>
  );
}
