import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, Search, X } from "lucide-react";
import { redirect } from "next/navigation";
import { FilterChips } from "@/components/history/filter-chips";
import { HistoryFeedView } from "@/components/history/history-feed";
import { MonthSwitcher } from "@/components/month-switcher";
import { currentMonthIST, isMonthKey, monthTitle, todayIST } from "@/lib/dates";
import { historyHref, type HistoryFilters } from "@/lib/history";
import { getHistory, searchHistory } from "@/lib/history-data";
import { getT } from "@/lib/i18n/server";
import { formatINR } from "@/lib/money";
import { getCurrentContext, getSpaceMembers } from "@/lib/spaces";
import { spaceIdSchema } from "@/lib/validation/spaces";

export const metadata: Metadata = { title: "History · Rozmarra" };

function param(v: string | string[] | undefined): string | null {
  return typeof v === "string" && v !== "" ? v : null;
}

export default async function HistoryPage({ searchParams }: PageProps<"/history">) {
  const ctx = await getCurrentContext();
  if (!ctx) redirect("/login");
  if (!ctx.space) redirect("/welcome");

  const query = await searchParams;
  const currentMonth = currentMonthIST();
  const members = await getSpaceMembers(ctx.space.id);

  // Bad or stale params (old month links, removed member) quietly fall back to defaults.
  const month = param(query.month);
  const member = param(query.member);
  const category = param(query.category);
  const filters: HistoryFilters = {
    month: month && isMonthKey(month) && month <= currentMonth ? month : currentMonth,
    member: member && members.some((m) => m.userId === member) ? member : null,
    category: category && spaceIdSchema.safeParse(category).success ? category : null,
  };

  const rawQ = param(query.q)?.trim() ?? "";
  const q = rawQ.length >= 2 ? rawQ.slice(0, 60) : null;

  if (q) {
    const [results, t] = await Promise.all([searchHistory(ctx.space.id, q), getT()]);
    const count = results.days.reduce((n, d) => n + d.bill_count, 0);
    return (
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col">
        <h1 className="sr-only">{t.history.searchTitle}</h1>
        <div className="rz-enter flex flex-col gap-4 px-5 pt-1">
          <SearchBox q={q} placeholder={t.history.searchPlaceholder} clearLabel={t.history.searchClear} />
          <div className="flex items-end justify-between gap-3">
            <p className="text-[13px] text-ink-2">{t.history.searchCount(count, q)}</p>
            <p className="font-display text-[28px] tabular-nums">{formatINR(results.month_total_paise)}</p>
          </div>
        </div>
        <HistoryFeedView
          days={results.days}
          today={todayIST()}
          filtered
          clearFiltersHref="/history"
          backHref={`/history?q=${encodeURIComponent(q)}`}
        />
      </main>
    );
  }

  const [feed, t] = await Promise.all([getHistory(ctx.space.id, filters), getT()]);
  const filtered = filters.member !== null || filters.category !== null;
  const here = historyHref(filters, currentMonth);

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col">
      <h1 className="sr-only">{t.nav.history}</h1>

      <div className="rz-enter flex flex-col gap-4 px-5 pt-1">
        <SearchBox q="" placeholder={t.history.searchPlaceholder} clearLabel={t.history.searchClear} />
        <MonthSwitcher
          month={filters.month}
          currentMonth={currentMonth}
          hrefFor={(m) => historyHref(filters, currentMonth, { month: m })}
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
            href={filters.month === currentMonth ? "/insights" : `/insights?month=${filters.month}`}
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
        filters={filters}
        currentMonth={currentMonth}
        members={members}
        categories={feed.categories}
        myId={ctx.user.id}
      />

      <HistoryFeedView
        days={feed.days}
        today={todayIST()}
        filtered={filtered}
        clearFiltersHref={historyHref(filters, currentMonth, { member: null, category: null })}
        backHref={here}
      />
    </main>
  );
}

/** Plain GET form: works before JS loads, and the URL can be shared. */
function SearchBox({ q, placeholder, clearLabel }: { q: string; placeholder: string; clearLabel: string }) {
  return (
    <form action="/history" role="search" className="relative">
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
          href="/history"
          aria-label={clearLabel}
          className="absolute top-0 right-0 flex size-12 items-center justify-center rounded-full text-ink-2 outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <X className="size-[18px]" aria-hidden />
        </Link>
      )}
    </form>
  );
}
