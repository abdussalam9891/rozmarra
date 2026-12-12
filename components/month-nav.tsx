import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { monthLabel, monthTitle, shiftMonth, type MonthKey } from "@/lib/dates";
import type { Dict } from "@/lib/i18n";
import { cn } from "@/lib/utils";

const iconButton =
  "flex size-12 shrink-0 items-center justify-center rounded-full text-ink outline-none focus-visible:ring-2 focus-visible:ring-ring";

/**
 * "‹ December ›" as the screen's title. No going past the current month. The
 * arrows' words are their labels. Takes `t` as a prop so it renders on the
 * server (app) and in the browser (demo).
 */
export function MonthNav({
  t,
  month,
  currentMonth,
  hrefFor,
}: {
  t: Dict;
  month: MonthKey;
  currentMonth: MonthKey;
  hrefFor: (month: MonthKey) => string;
}) {
  const prev = shiftMonth(month, -1);
  const next = shiftMonth(month, 1);
  const hasNext = next <= currentMonth;
  return (
    <nav aria-label={t.month.aria} className="flex min-w-0 items-center">
      <Link href={hrefFor(prev)} aria-label={`${t.month.prev}: ${monthLabel(prev, t.dates)}`} className={iconButton}>
        <ChevronLeft className="size-5" aria-hidden />
      </Link>
      <h2 className="rz-title truncate px-1 text-[20px] tabular-nums" aria-live="polite">
        {monthTitle(month, currentMonth, t.dates)}
      </h2>
      {hasNext ? (
        <Link href={hrefFor(next)} aria-label={`${t.month.next}: ${monthLabel(next, t.dates)}`} className={iconButton}>
          <ChevronRight className="size-5" aria-hidden />
        </Link>
      ) : (
        <span aria-hidden className={cn(iconButton, "text-ink-3/50")}>
          <ChevronRight className="size-5" />
        </span>
      )}
    </nav>
  );
}

/** A round 48px icon button's look, for the header's right side. */
export const headerIconButton = iconButton;
