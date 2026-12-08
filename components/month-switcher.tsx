import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { monthLabel, shiftMonth, type MonthKey } from "@/lib/dates";
import { getT } from "@/lib/i18n/server";

/** ‹ Pichla · December 2026 · Agla ›. No going past the current month. */
export async function MonthSwitcher({
  month,
  currentMonth,
  hrefFor,
}: {
  month: MonthKey;
  currentMonth: MonthKey;
  hrefFor: (month: MonthKey) => string;
}) {
  const t = await getT();
  const next = shiftMonth(month, 1);
  const hasNext = next <= currentMonth;
  const btn =
    "flex h-12 items-center gap-1 rounded-lg px-2 text-sm text-muted-foreground hover:bg-muted";

  return (
    <nav aria-label={t.month.aria} className="flex items-center justify-between px-2">
      <Link href={hrefFor(shiftMonth(month, -1))} className={btn}>
        <ChevronLeft className="size-5" aria-hidden />
        {t.month.prev}
      </Link>
      <p className="text-base font-semibold" aria-live="polite">
        {monthLabel(month)}
      </p>
      {hasNext ? (
        <Link href={hrefFor(next)} className={btn}>
          {t.month.next}
          <ChevronRight className="size-5" aria-hidden />
        </Link>
      ) : (
        <span className={`${btn} invisible`} aria-hidden>
          {t.month.next}
          <ChevronRight className="size-5" />
        </span>
      )}
    </nav>
  );
}
