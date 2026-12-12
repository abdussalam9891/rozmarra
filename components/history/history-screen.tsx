import type { ISODate, MonthKey } from "@/lib/dates";
import { historyHref, type HistoryFeed, type HistoryFilters } from "@/lib/history";
import type { Dict } from "@/lib/i18n";
import { formatINR } from "@/lib/money";
import type { AppPaths } from "@/lib/paths";
import type { SpaceMember } from "@/lib/spaces";
import { HistoryFeedView } from "./history-feed";
import { HistoryHeader, SearchBox } from "./history-header";

// Both screens only draw what they are given: the app renders them on the
// server with data from Supabase, the demo in the browser from its own store.

type Common = { t: Dict; paths: AppPaths; today: ISODate; feed: HistoryFeed };

/** One month's feed: "‹ December ›", its total, and the days. Search and filters wait behind a button. */
export function HistoryScreen({
  t,
  paths,
  today,
  feed,
  filters,
  currentMonth,
  members,
  myId,
  fromInsights = false,
}: Common & {
  filters: HistoryFilters;
  currentMonth: MonthKey;
  members: SpaceMember[];
  myId: string;
  fromInsights?: boolean;
}) {
  const filtered = filters.member !== null || filters.category !== null;
  const href = (patch: Partial<HistoryFilters>) =>
    historyHref(filters, currentMonth, patch, paths.history);

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col">
      <h1 className="sr-only">{t.nav.history}</h1>

      <HistoryHeader
        historyPath={paths.history}
        filters={filters}
        currentMonth={currentMonth}
        totalPaise={feed.month_total_paise}
        members={members}
        categories={feed.categories}
        myId={myId}
        fromInsights={fromInsights}
      />

      <HistoryFeedView
        days={feed.days}
        today={today}
        filtered={filtered}
        family={members.length > 1}
        clearFiltersHref={href({ member: null, category: null })}
        backHref={href({})}
      />
    </main>
  );
}

/** Search results of all time, in the same feed. */
export function HistorySearchScreen({
  t,
  paths,
  today,
  feed: results,
  q,
  family,
}: Common & { q: string; family: boolean }) {
  const count = results.days.reduce((n, d) => n + d.bill_count, 0);

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col">
      <h1 className="sr-only">{t.history.searchTitle}</h1>
      <div className="rz-enter flex flex-col gap-4 px-5 pt-1">
        <SearchBox key={q} q={q} path={paths.history} />
        <div className="flex items-end justify-between gap-3">
          <p className="text-sm text-ink-2">{t.history.searchCount(count, q)}</p>
          <p className="font-display text-[28px] tabular-nums">{formatINR(results.month_total_paise)}</p>
        </div>
      </div>
      <HistoryFeedView
        days={results.days}
        today={today}
        filtered
        family={family}
        clearFiltersHref={paths.history}
        backHref={`${paths.history}?q=${encodeURIComponent(q)}`}
      />
    </main>
  );
}
