import { cn } from "@/lib/utils";

type Props = React.ComponentProps<"button"> & { selected?: boolean };

/** Small selectable chip (date, payment mode). 48px tall for thumbs. */
export function Chip({ selected, className, children, ...props }: Props) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={cn(
        "flex h-12 shrink-0 items-center gap-1.5 rounded-full border px-4 text-sm whitespace-nowrap transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
        selected
          ? "border-primary bg-primary/10 font-semibold text-primary"
          : "border-border bg-background text-foreground active:bg-muted",
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}
