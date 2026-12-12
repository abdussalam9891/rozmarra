"use client";

import Link from "next/link";
import { CategoryIcon } from "@/components/category-icon";
import { useT } from "@/components/i18n/i18n-provider";
import type { MonthKey } from "@/lib/dates";
import { firstName, historyHref, type HistoryFeed, type HistoryFilters } from "@/lib/history";
import type { SpaceMember } from "@/lib/spaces";
import { cn } from "@/lib/utils";

/* Quiet 36px pill inside a 48px-tall link (thumb target). */
const chip = "group flex h-12 shrink-0 items-center outline-none";
const pill =
  "flex h-9 items-center gap-1.5 rounded-full px-3.5 text-sm whitespace-nowrap transition-colors duration-[var(--dur-state)] group-focus-visible:ring-2 group-focus-visible:ring-ring";
const on = "bg-ink font-semibold text-paper";
const off = "bg-sunk font-medium text-ink-2";
const row = "-mx-5 flex gap-1.5 overflow-x-auto px-5 [scrollbar-width:none]";

/**
 * People in one row (only in a family), the categories used this month in the next.
 * Member and category filters combine; tapping an active chip clears it. Plain links,
 * so they work before JS loads and the URL can be shared.
 */
export function FilterChips({
  historyPath,
  filters,
  currentMonth,
  members,
  categories,
  myId,
}: {
  historyPath: string;
  filters: HistoryFilters;
  currentMonth: MonthKey;
  members: SpaceMember[];
  categories: HistoryFeed["categories"];
  myId: string;
}) {
  const t = useT();
  const href = (patch: Partial<HistoryFilters>) => historyHref(filters, currentMonth, patch, historyPath);

  return (
    <div role="group" aria-label={t.history.filterAria} className="flex flex-col pt-1">
      {members.length > 1 && (
        <div className={row} aria-label={t.history.filterPeople} role="group">
          {members.map((m) => {
            const active = filters.member === m.userId;
            return (
              <Link
                key={m.userId}
                href={href({ member: active ? null : m.userId })}
                aria-current={active ? "true" : undefined}
                className={chip}
              >
                <span className={cn(pill, active ? on : off)}>
                  {m.userId === myId ? t.history.me : firstName(m.displayName, t.common.someone)}
                </span>
              </Link>
            );
          })}
        </div>
      )}

      {categories.length > 0 && (
        <div className={row} aria-label={t.history.filterCategories} role="group">
          {categories.map((c) => {
            const active = filters.category === c.id;
            return (
              <Link
                key={c.id}
                href={href({ category: active ? null : c.id })}
                aria-current={active ? "true" : undefined}
                className={chip}
              >
                <span className={cn(pill, "pl-1.5", active ? on : off)}>
                  <CategoryIcon emoji={c.emoji} size={24} inverted={active} />
                  {c.name}
                </span>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
