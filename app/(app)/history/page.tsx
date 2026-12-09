import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { redirect } from "next/navigation";
import { FilterChips } from "@/components/history/filter-chips";
import { HistoryFeedView } from "@/components/history/history-feed";
import { MonthSwitcher } from "@/components/month-switcher";
import { currentMonthIST, isMonthKey, todayIST } from "@/lib/dates";
import { historyHref, type HistoryFilters } from "@/lib/history";
import { getHistory } from "@/lib/history-data";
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

  const [feed, t] = await Promise.all([getHistory(ctx.space.id, filters), getT()]);
  const filtered = filters.member !== null || filters.category !== null;
  const here = historyHref(filters, currentMonth);

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col">
      <h1 className="sr-only">History</h1>

      <div className="sticky top-[calc(3.5rem+env(safe-area-inset-top))] z-20 flex flex-col gap-2 border-b bg-background/95 pt-2 pb-3 backdrop-blur">
        <MonthSwitcher
          month={filters.month}
          currentMonth={currentMonth}
          hrefFor={(m) => historyHref(filters, currentMonth, { month: m })}
        />
        <FilterChips
          filters={filters}
          currentMonth={currentMonth}
          members={members}
          categories={feed.categories}
          myId={ctx.user.id}
        />
      </div>

      {/* Tap the total to open that month's breakdown in Insights. */}
      <Link
        href={filters.month === currentMonth ? "/insights" : `/insights?month=${filters.month}`}
        className="mx-2 mt-1 flex min-h-12 items-center justify-between gap-3 rounded-lg px-2 text-sm text-muted-foreground active:bg-muted"
      >
        <span>
          {filtered ? t.history.filteredTotal : t.history.monthTotal}:{" "}
          <strong className="text-base text-foreground">{formatINR(feed.month_total_paise)}</strong>
        </span>
        <span className="flex shrink-0 items-center gap-0.5 font-medium text-primary">
          {t.history.seeDetails}
          <ChevronRight className="size-4" aria-hidden />
        </span>
      </Link>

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
