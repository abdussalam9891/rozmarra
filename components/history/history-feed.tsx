"use client";

import { useState } from "react";
import Link from "next/link";
import { useT } from "@/components/i18n/i18n-provider";
import { dayLabel, type ISODate } from "@/lib/dates";
import { billTitle, firstName, type HistoryBill, type HistoryDay } from "@/lib/history";
import { formatINR } from "@/lib/money";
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

export function HistoryFeedView({ days, today, filtered, clearFiltersHref, backHref }: Props) {
  const [openBill, setOpenBill] = useState<HistoryBill | null>(null);
  const t = useT();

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

  return (
    <>
      <div className="flex flex-col gap-4 pt-3 pb-4">
        {days.map((d) => (
          <section key={d.day} aria-labelledby={`day-${d.day}`}>
            <h2
              id={`day-${d.day}`}
              className="flex items-baseline justify-between px-4 pb-1 text-sm font-semibold text-muted-foreground"
            >
              <span>
                {dayLabel(d.day, today, { today: t.common.today, yesterday: t.common.yesterday })} ·{" "}
                {formatINR(d.total_paise)}
              </span>
              {d.price_missing_count > 0 && (
                <span className="text-xs font-medium text-orange-700">
                  {t.history.priceMissingCount(d.price_missing_count)}
                </span>
              )}
            </h2>
            <ul className="divide-y border-y">
              {d.bills.map((b) => (
                <li key={b.id}>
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

  return (
    <button
      type="button"
      onClick={onOpen}
      className="flex min-h-16 w-full items-center gap-3 px-4 py-2 text-left active:bg-muted"
    >
      <span aria-hidden className="w-8 shrink-0 text-center text-2xl">
        {bill.category_emoji}
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-base">{title}</span>
        <span className="truncate text-sm text-muted-foreground">
          {itemised ? `${bill.category_name} · ${who}` : who}
          {bill.note ? ` · ${bill.note}` : ""}
        </span>
      </span>
      <span className="shrink-0 text-base font-semibold tabular-nums">
        {bill.total_paise === null ? <PriceMissingTag /> : formatINR(bill.total_paise)}
      </span>
    </button>
  );
}
