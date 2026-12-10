import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { monthLabel, monthLabelShort, shiftMonth, type MonthKey } from "@/lib/dates";
import type { Dict } from "@/lib/i18n";
import { cn } from "@/lib/utils";

/**
 * Segmented pill: ‹ Pichla · Dec 2026 · Agla ›. No going past the current
 * month. The arrows keep their words (every icon has a label). Takes `t` as a
 * prop so it renders on the server (app) and in the browser (demo).
 */
export function MonthSwitcher({
  t,
  month,
  currentMonth,
  hrefFor,
  className,
}: {
  t: Dict;
  month: MonthKey;
  currentMonth: MonthKey;
  hrefFor: (month: MonthKey) => string;
  className?: string;
}) {
  const next = shiftMonth(month, 1);
  const hasNext = next <= currentMonth;
  const side =
    "flex h-full items-center gap-0.5 rounded-full px-3 text-[13px] font-medium text-ink-2 outline-none focus-visible:ring-2 focus-visible:ring-ring";

  return (
    <nav
      aria-label={t.month.aria}
      className={cn("flex h-12 w-fit items-center rounded-full bg-sunk p-1", className)}
    >
      <Link href={hrefFor(shiftMonth(month, -1))} className={side}>
        <ChevronLeft className="size-4" aria-hidden />
        {t.month.prev}
      </Link>
      <p
        className="flex h-full items-center rounded-full bg-surface px-3.5 text-[13px] font-semibold text-ink tabular-nums"
        aria-live="polite"
      >
        <span aria-hidden>{monthLabelShort(month, t.dates)}</span>
        <span className="sr-only">{monthLabel(month, t.dates)}</span>
      </p>
      {hasNext ? (
        <Link href={hrefFor(next)} className={side}>
          {t.month.next}
          <ChevronRight className="size-4" aria-hidden />
        </Link>
      ) : (
        <span className={cn(side, "text-ink-3/60")} aria-hidden>
          {t.month.next}
          <ChevronRight className="size-4" />
        </span>
      )}
    </nav>
  );
}
