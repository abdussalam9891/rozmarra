"use client";

import { useState } from "react";
import { RotateCcw } from "lucide-react";
import { notify } from "@/lib/notify";
import { CategoryIcon } from "@/components/category-icon";
import { EmptyState } from "@/components/empty-state";
import { useT } from "@/components/i18n/i18n-provider";
import { restoreBillAction } from "@/lib/actions/bills";
import { dayLabel, type ISODate } from "@/lib/dates";
import { daysLeft, type DeletedBill } from "@/lib/deleted-bills";
import { firstName } from "@/lib/history";
import { formatINR } from "@/lib/money";
import { cn } from "@/lib/utils";

type Props = {
  bills: DeletedBill[];
  /** IST today and the time, from the server, so the labels match its render. */
  today: ISODate;
  nowMs: number;
  /** More than one person in the home: say who logged each bill. */
  family: boolean;
};

/** Settings → Recently deleted: the list, with "Wapas laao" on each bill the user may restore. */
export function DeletedList({ bills: initial, today, nowMs, family }: Props) {
  const t = useT();
  const [bills, setBills] = useState(initial);
  const [restoring, setRestoring] = useState<string | null>(null);

  if (bills.length === 0) {
    return <EmptyState line={t.deleted.empty} href="/history" action={t.deleted.emptyAction} quiet />;
  }

  async function restore(bill: DeletedBill) {
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      notify.error(t.history.restoreOffline);
      return;
    }
    setRestoring(bill.id);
    try {
      const res = await restoreBillAction(bill.id);
      if (!res.ok) {
        notify.error(res.error);
        return;
      }
      setBills((list) => list.filter((b) => b.id !== bill.id));
      notify.success(t.history.restored);
    } catch {
      notify.error(t.err.restoreFailed);
    } finally {
      setRestoring(null);
    }
  }

  const someLocked = bills.some((b) => !b.canRestore);

  return (
    <div className="rz-enter flex flex-col gap-3">
      <p className="px-1 text-sm text-ink-2">
        {t.deleted.intro}
        {someLocked && ` ${t.deleted.onlyAdder}`}
      </p>
      <ul className="overflow-hidden rounded-[18px] bg-surface">
        {bills.map((b) => {
          const busy = restoring === b.id;
          const meta = [dayLabel(b.spentOn, today, t.common, t.dates)];
          if (family) meta.push(firstName(b.addedByName, t.common.someone));
          return (
            <li key={b.id} className="group/row flex items-center gap-3 pl-3.5">
              <CategoryIcon emoji={b.categoryEmoji} size={40} />
              {/* The hairline starts after the icon, and not above the first row. */}
              <div className="flex min-h-[76px] min-w-0 flex-1 items-center gap-2 border-t border-line py-2.5 pr-3 group-first/row:border-t-0">
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <p className="truncate text-base font-medium">
                    {b.title}
                    {b.title !== b.categoryName && <span className="sr-only"> · {b.categoryName}</span>}
                  </p>
                  <p className="truncate text-sm text-ink-2">
                    <span className="font-semibold text-ink tabular-nums">
                      {b.totalPaise === null ? t.common.priceMissing : formatINR(b.totalPaise)}
                    </span>
                    {` · ${meta.join(" · ")}`}
                  </p>
                  <p className="truncate text-sm text-ink-3">{t.deleted.daysLeft(daysLeft(b.deletedAt, new Date(nowMs)))}</p>
                </div>
                {b.canRestore && (
                  <button
                    type="button"
                    onClick={() => restore(b)}
                    disabled={restoring !== null}
                    aria-label={busy ? t.deleted.restoring : t.deleted.restoreAria(b.title)}
                    aria-busy={busy}
                    className={cn(
                      "flex h-12 shrink-0 items-center gap-1.5 rounded-full bg-sunk px-3.5 text-sm font-semibold text-brand-ink outline-none transition-opacity focus-visible:ring-2 focus-visible:ring-ring active:bg-sunk/60",
                      restoring !== null && !busy && "opacity-60",
                    )}
                  >
                    <RotateCcw className={cn("size-4", busy && "animate-spin [animation-direction:reverse]")} aria-hidden />
                    {t.deleted.restore}
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
