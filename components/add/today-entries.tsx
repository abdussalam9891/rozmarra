"use client";

import { CategoryIcon } from "@/components/category-icon";
import { useT } from "@/components/i18n/i18n-provider";
import type { TodayEntry } from "@/lib/add-data";
import { formatINR } from "@/lib/money";

/** The last few things written today, so it's easy to see what is already in. */
export function TodayEntries({ entries }: { entries: TodayEntry[] }) {
  const t = useT();
  if (entries.length === 0) return null;
  return (
    <section aria-labelledby="today_entries" className="rz-enter rz-enter-2 px-5 pt-3">
      <h2 id="today_entries" className="eyebrow pb-1">
        {t.add.todayEntries}
      </h2>
      <ul className="divide-y divide-line">
        {entries.map((entry) => (
          <li key={entry.id} className="flex h-11 items-center gap-2.5 text-[15px]">
            <CategoryIcon emoji={entry.emoji} size={28} />
            <span className="min-w-0 flex-1 truncate">{entry.title}</span>
            <span className="shrink-0 text-ink-2 tabular-nums">
              {entry.totalPaise === null ? t.common.priceMissing : formatINR(entry.totalPaise)}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
