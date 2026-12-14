import { cn } from "@/lib/utils";

/** The on/off pill at the end of a switch row. Purely visual: the row is the button. */
export function SwitchTrack({ on }: { on: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        "relative h-7 w-12 shrink-0 rounded-full transition-colors duration-[var(--dur-state)]",
        on ? "bg-brand" : "bg-sunk",
      )}
    >
      <span
        className={cn(
          "absolute top-0.5 left-0.5 size-6 rounded-full bg-primary-foreground shadow-sm transition-transform duration-[var(--dur-state)]",
          on && "translate-x-5",
        )}
      />
    </span>
  );
}
