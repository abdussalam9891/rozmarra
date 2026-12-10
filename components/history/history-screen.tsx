import Form from "next/form";
import Link from "next/link";
import { ChevronRight, Search, X } from "lucide-react";
import { MonthSwitcher } from "@/components/month-switcher";
import { monthTitle, type ISODate, type MonthKey } from "@/lib/dates";
import { historyHref, type HistoryFeed, type HistoryFilters } from "@/lib/history";
import type { Dict } from "@/lib/i18n";
import { formatINR } from "@/lib/money";
import type { AppPaths } from "@/lib/paths";
import type { SpaceMember } from "@/lib/spaces";
import { FilterChips } from "./filter-chips";
import { HistoryFeedView } from "./history-feed";

// Both screens only draw what they are given: the app renders them on the
// server with data from Supabase, the demo in the browser from its own store.

type Common = { t: Dict; paths: AppPaths; today: ISODate; feed: HistoryFeed };

/** One month's feed, with the month switcher and filters. */
export function HistoryScreen({
  t,
  paths,
  today,
  feed,
  filters,
  currentMonth,
  members,
  myId,
}: Common & {
  filters: HistoryFilters;
  currentMonth: MonthKey;
  members: SpaceMember[];
  myId: string;
}) {
  const filtered = filters.member !== null || filters.category !== null;
  const href = (patch: Partial<HistoryFilters>) =>
    historyHref(filters, currentMonth, patch, paths.history);

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col">
      <h1 className="sr-only">{t.nav.history}</h1>

      <div className="rz-enter flex flex-col gap-4 px-5 pt-1">
        <SearchBox key="" q="" t={t} path={paths.history} />
        <MonthSwitcher
          t={t}
          month={filters.month}
          currentMonth={currentMonth}
          hrefFor={(m) => href({ month: m })}
        />

        {/* Month and its total; tap the total to open that month in Insights. */}
        <div className="flex items-end justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-1.5">
            <p className="font-display truncate text-[28px]">
              {monthTitle(filters.month, currentMonth, t.dates)}
            </p>
            <p className="text-[13px] text-ink-2">
              {filtered ? t.history.filteredTotal : t.history.monthTotal}
            </p>
          </div>
          <Link
            href={filters.month === currentMonth ? paths.insights : `${paths.insights}?month=${filters.month}`}
            className="-mr-2 flex shrink-0 flex-col items-end gap-1.5 rounded-[14px] px-2 py-1 outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span className="font-display text-[28px] tabular-nums">
              {formatINR(feed.month_total_paise)}
            </span>
            <span className="flex items-center gap-0.5 text-[13px] font-medium text-ink-2">
              {t.history.seeDetails}
              <ChevronRight className="size-3.5" aria-hidden />
            </span>
          </Link>
        </div>
      </div>

      <FilterChips
        t={t}
        historyPath={paths.history}
        filters={filters}
        currentMonth={currentMonth}
        members={members}
        categories={feed.categories}
        myId={myId}
      />

      <HistoryFeedView
        days={feed.days}
        today={today}
        filtered={filtered}
        clearFiltersHref={href({ member: null, category: null })}
        backHref={href({})}
      />
    </main>
  );
}

/** Search results of all time, in the same feed. */
export function HistorySearchScreen({ t, paths, today, feed: results, q }: Common & { q: string }) {
  const count = results.days.reduce((n, d) => n + d.bill_count, 0);

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col">
      <h1 className="sr-only">{t.history.searchTitle}</h1>
      <div className="rz-enter flex flex-col gap-4 px-5 pt-1">
        <SearchBox key={q} q={q} t={t} path={paths.history} />
        <div className="flex items-end justify-between gap-3">
          <p className="text-[13px] text-ink-2">{t.history.searchCount(count, q)}</p>
          <p className="font-display text-[28px] tabular-nums">{formatINR(results.month_total_paise)}</p>
        </div>
      </div>
      <HistoryFeedView
        days={results.days}
        today={today}
        filtered
        clearFiltersHref={paths.history}
        backHref={`${paths.history}?q=${encodeURIComponent(q)}`}
      />
    </main>
  );
}

/**
 * GET form: works before JS loads, and the URL can be shared. next/form makes
 * it a client navigation, so the demo's in-memory data survives a search.
 * Give it a `key` per query, or the box keeps the old text after that navigation.
 */
function SearchBox({ q, t, path }: { q: string; t: Dict; path: string }) {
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
        className="h-12 w-full rounded-full bg-sunk pr-12 pl-11 text-[15px] text-ink outline-none placeholder:text-ink-3 focus-visible:ring-2 focus-visible:ring-ring"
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
