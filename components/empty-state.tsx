import Link from "next/link";
import { LogoMark } from "@/components/logo-mark";
import { cn } from "@/lib/utils";

/**
 * Empty screen: the logo mark in outline (--ink-3), one serif line, one
 * action. No stock illustrations. `quiet` makes the action a --sunk pill
 * (e.g. "Show all" after a filter) instead of the ink one.
 */
export function EmptyState({
  line,
  href,
  action,
  quiet = false,
}: {
  line: string;
  href: string;
  action: string;
  quiet?: boolean;
}) {
  return (
    <div className="rz-enter flex flex-1 flex-col items-start justify-center gap-5 px-5 py-10">
      <LogoMark outline size={56} className="text-ink-3" />
      <p className="font-display max-w-[16em] text-[28px] leading-[1.15] text-ink">{line}</p>
      <Link
        href={href}
        className={cn(
          "inline-flex h-12 items-center rounded-full px-6 text-[15px] font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
          quiet ? "bg-sunk text-ink" : "bg-ink text-paper",
        )}
      >
        {action}
      </Link>
    </div>
  );
}
