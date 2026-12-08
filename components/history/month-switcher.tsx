import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { monthLabel, shiftMonth, type MonthKey } from "@/lib/dates";
import { historyHref, type HistoryFilters } from "@/lib/history";

/** ‹ December 2026 ›. No going past the current month. */
export function MonthSwitcher({
  filters,
  currentMonth,
}: {
  filters: HistoryFilters;
  currentMonth: MonthKey;
}) {
  const prev = shiftMonth(filters.month, -1);
  const next = shiftMonth(filters.month, 1);
  const hasNext = next <= currentMonth;
  const btn =
    "flex h-12 items-center gap-1 rounded-lg px-2 text-sm text-muted-foreground hover:bg-muted";

  return (
    <nav aria-label="Mahina" className="flex items-center justify-between px-2">
      <Link href={historyHref(filters, currentMonth, { month: prev })} className={btn}>
        <ChevronLeft className="size-5" aria-hidden />
        Pichla
      </Link>
      <p className="text-base font-semibold" aria-live="polite">
        {monthLabel(filters.month)}
      </p>
      {hasNext ? (
        <Link href={historyHref(filters, currentMonth, { month: next })} className={btn}>
          Agla
          <ChevronRight className="size-5" aria-hidden />
        </Link>
      ) : (
        <span className={`${btn} invisible`} aria-hidden>
          Agla
          <ChevronRight className="size-5" />
        </span>
      )}
    </nav>
  );
}
