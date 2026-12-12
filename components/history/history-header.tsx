"use client";

import { useState } from "react";
import Form from "next/form";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Search, X } from "lucide-react";
import { useT } from "@/components/i18n/i18n-provider";
import { monthLabel, monthTitle, shiftMonth, type MonthKey } from "@/lib/dates";
import { firstName, historyHref, type HistoryFeed, type HistoryFilters } from "@/lib/history";
import { formatINR } from "@/lib/money";
import type { SpaceMember } from "@/lib/spaces";
import { cn } from "@/lib/utils";
import { FilterChips } from "./filter-chips";

const focusRing = "outline-none focus-visible:ring-2 focus-visible:ring-ring";
const iconButton = `flex size-12 shrink-0 items-center justify-center rounded-full text-ink ${focusRing}`;

/**
 * "‹ December ›" and the month's total; everything else waits behind the search
 * button: the search box and the filter chips. An active filter always shows as
 * one pill, so it's never a hidden state.
 */
export function HistoryHeader({
  historyPath,
  filters,
  currentMonth,
  totalPaise,
  members,
  categories,
  myId,
}: {
  historyPath: string;
  filters: HistoryFilters;
  currentMonth: MonthKey;
  totalPaise: number;
  members: SpaceMember[];
  categories: HistoryFeed["categories"];
  myId: string;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const href = (patch: Partial<HistoryFilters>) => historyHref(filters, currentMonth, patch, historyPath);
  const prev = shiftMonth(filters.month, -1);
  const next = shiftMonth(filters.month, 1);
  const hasNext = next <= currentMonth;

  const member = members.find((m) => m.userId === filters.member);
  const category = categories.find((c) => c.id === filters.category);
  const active = [
    member && (member.userId === myId ? t.history.me : firstName(member.displayName, t.common.someone)),
    category?.name,
  ].filter(Boolean) as string[];

  return (
    <div className="rz-enter flex flex-col px-5">
      <div className="-mx-3 flex items-center">
        <nav aria-label={t.month.aria} className="flex min-w-0 items-center">
          <Link href={href({ month: prev })} aria-label={`${t.month.prev}: ${monthLabel(prev, t.dates)}`} className={iconButton}>
            <ChevronLeft className="size-5" aria-hidden />
          </Link>
          <h2 className="rz-title truncate px-1 text-[20px] tabular-nums" aria-live="polite">
            {monthTitle(filters.month, currentMonth, t.dates)}
          </h2>
          {hasNext ? (
            <Link href={href({ month: next })} aria-label={`${t.month.next}: ${monthLabel(next, t.dates)}`} className={iconButton}>
              <ChevronRight className="size-5" aria-hidden />
            </Link>
          ) : (
            <span aria-hidden className={cn(iconButton, "text-ink-3/50")}>
              <ChevronRight className="size-5" />
            </span>
          )}
        </nav>
        <button
          type="button"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          aria-controls="history_search"
          aria-label={open ? t.history.searchHide : t.history.searchShow}
          className={cn(iconButton, "ml-auto", open && "bg-sunk")}
        >
          {open ? <X className="size-5" aria-hidden /> : <Search className="size-5" aria-hidden />}
        </button>
      </div>

      <p className="font-display text-[56px] leading-[1.1] tabular-nums">
        <span className="sr-only">{active.length > 0 ? t.history.filteredTotal : t.history.monthTotal}: </span>
        <span className="rupee">₹</span>
        {formatINR(totalPaise).replace("₹", "")}
      </p>

      {active.length > 0 && (
        <Link
          href={href({ member: null, category: null })}
          aria-label={`${t.history.filterPill(active.join(", "))}. ${t.history.filterClear}`}
          className={`group -ml-1 flex h-11 w-fit max-w-full items-center rounded-full px-1 ${focusRing}`}
        >
          <span className="flex h-8 min-w-0 items-center gap-1 rounded-full bg-ink pr-2 pl-3 text-sm font-medium text-paper">
            <span className="truncate">{t.history.filterPill(active.join(" · "))}</span>
            <X className="size-4 shrink-0" aria-hidden />
          </span>
        </Link>
      )}

      {open && (
        <div id="history_search" className="flex flex-col pt-2">
          <SearchBox q="" path={historyPath} autoFocus />
          <FilterChips
            historyPath={historyPath}
            filters={filters}
            currentMonth={currentMonth}
            members={members}
            categories={categories}
            myId={myId}
          />
        </div>
      )}
    </div>
  );
}

/**
 * GET form: works before JS loads, and the URL can be shared. next/form makes
 * it a client navigation, so the demo's in-memory data survives a search.
 * Give it a `key` per query, or the box keeps the old text after that navigation.
 */
export function SearchBox({ q, path, autoFocus }: { q: string; path: string; autoFocus?: boolean }) {
  const t = useT();
  const placeholder = t.history.searchPlaceholder;
  return (
    <Form action={path} role="search" className="relative">
      <Search className="pointer-events-none absolute top-1/2 left-4 size-[18px] -translate-y-1/2 text-ink-3" aria-hidden />
      <input
        type="search"
        name="q"
        defaultValue={q}
        placeholder={placeholder}
        aria-label={placeholder}
        minLength={2}
        maxLength={60}
        enterKeyHint="search"
        autoFocus={autoFocus}
        className="h-12 w-full rounded-full bg-sunk pr-12 pl-11 text-base text-ink outline-none placeholder:text-ink-3 focus-visible:ring-2 focus-visible:ring-ring"
      />
      {q && (
        <Link
          href={path}
          aria-label={t.history.searchClear}
          className="absolute top-0 right-0 flex size-12 items-center justify-center rounded-full text-ink-2 outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <X className="size-[18px]" aria-hidden />
        </Link>
      )}
    </Form>
  );
}
