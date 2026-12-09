"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CategoryIcon } from "@/components/category-icon";
import { useT } from "@/components/i18n/i18n-provider";
import { PAYMENT_LABELS } from "@/lib/bill-draft";
import { dayLabel, formatTimeIST, toISTDate, type ISODate } from "@/lib/dates";
import { billTitle, firstName, type HistoryBill, type HistoryDay } from "@/lib/history";
import { formatINR } from "@/lib/money";
import { cn } from "@/lib/utils";
import { BillDetailSheet } from "./bill-detail-sheet";
import { PriceMissingTag } from "./price-missing-tag";

type Props = {
  days: HistoryDay[];
  today: ISODate;
  filtered: boolean;
  clearFiltersHref: string;
  /** Current /history URL, so Edit can come back to the same month and filters. */
  backHref: string;
};

/** Rows stagger in on the first History visit of a session only. */
let introPlayed = false;

export function HistoryFeedView({ days, today, filtered, clearFiltersHref, backHref }: Props) {
  const [openBill, setOpenBill] = useState<HistoryBill | null>(null);
  const [animateRows] = useState(() => !introPlayed);
  const t = useT();

  useEffect(() => {
    introPlayed = true;
  }, []);

  if (days.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
        <p className="text-4xl" aria-hidden>
          🧾
        </p>
        {filtered ? (
          <>
            <p className="text-base">{t.history.emptyFiltered}</p>
            <Link
              href={clearFiltersHref}
              className="inline-flex h-12 items-center rounded-xl border px-5 text-base"
            >
              {t.history.showAll}
            </Link>
          </>
        ) : (
          <>
            <p className="text-base">{t.history.empty}</p>
            <Link
              href="/add"
              className="inline-flex h-12 items-center rounded-xl bg-primary px-5 text-base font-medium text-primary-foreground"
            >
              {t.common.addExpense}
            </Link>
          </>
        )}
      </div>
    );
  }

  let rowIndex = 0;

  return (
    <>
      <div className="flex flex-col gap-6 pt-4 pb-4">
        {days.map((d) => (
          <section key={d.day} aria-labelledby={`day-${d.day}`}>
            {/* Sticks under the app header while its day scrolls by. */}
            <h2
              id={`day-${d.day}`}
              className="sticky top-[calc(4rem+env(safe-area-inset-top))] z-10 flex items-baseline justify-between gap-3 bg-background/95 px-5 py-2 text-[13px] font-semibold tracking-[0.06em] text-ink-2 uppercase backdrop-blur-md"
            >
              <span className="tabular-nums">
                {dayLabel(d.day, today, { today: t.common.today, yesterday: t.common.yesterday })} ·{" "}
                {formatINR(d.total_paise)}
              </span>
              {d.price_missing_count > 0 && (
                <span className="text-xs font-semibold tracking-normal text-up-ink normal-case">
                  {t.history.priceMissingCount(d.price_missing_count)}
                </span>
              )}
            </h2>
            <ul className="mx-5 overflow-hidden rounded-[18px] bg-surface">
              {d.bills.map((b) => (
                <li
                  key={b.id}
                  className={cn("group/row", animateRows && "rz-row")}
                  style={animateRows ? ({ "--i": rowIndex++ } as React.CSSProperties) : undefined}
                >
                  <BillRow bill={b} onOpen={() => setOpenBill(b)} />
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      <BillDetailSheet
        bill={openBill}
        today={today}
        backHref={backHref}
        onClose={() => setOpenBill(null)}
      />
    </>
  );
}

function BillRow({ bill, onOpen }: { bill: HistoryBill; onOpen: () => void }) {
  const t = useT();
  const title = billTitle(bill);
  const itemised = bill.items.length > 0;
  const who = firstName(bill.added_by_name, t.common.someone);
  // Time only when logged on the day it's dated: for a back-dated bill it would be misleading.
  const time = toISTDate(bill.created_at) === bill.spent_on ? formatTimeIST(bill.created_at) : null;
  const meta = [who, time, PAYMENT_LABELS[bill.payment_mode], bill.note]
    .filter(Boolean)
    .join(" · ");

  return (
    <button
      type="button"
      onClick={onOpen}
      className="flex min-h-16 w-full items-center gap-3 pl-3.5 text-left outline-none focus-visible:bg-brand-soft active:bg-sunk/60"
    >
      <CategoryIcon emoji={bill.category_emoji} size={40} />
      {/* The hairline starts after the icon (inset), and not above the first row. */}
      <span className="flex min-h-16 min-w-0 flex-1 items-center gap-3 border-t border-line py-2.5 pr-4 group-first/row:border-t-0">
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="truncate text-[15px] font-medium">{title}</span>
          <span className="truncate text-[13px] text-ink-2">
            {itemised && <span className="sr-only">{bill.category_name} · </span>}
            {meta}
          </span>
        </span>
        <span className="shrink-0 text-[17px] text-ink tabular-nums">
          {bill.total_paise === null ? <PriceMissingTag /> : formatINR(bill.total_paise)}
        </span>
      </span>
    </button>
  );
}
