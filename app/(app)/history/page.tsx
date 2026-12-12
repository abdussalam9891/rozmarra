import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { HistoryScreen, HistorySearchScreen } from "@/components/history/history-screen";
import { currentMonthIST, todayIST } from "@/lib/dates";
import { parseHistoryQuery } from "@/lib/history-query";
import { getHistory, searchHistory } from "@/lib/history-data";
import { getT } from "@/lib/i18n/server";
import { APP_PATHS } from "@/lib/paths";
import { getCurrentContext, getSpaceMembers } from "@/lib/spaces";

export const metadata: Metadata = { title: "History · Rozmarra" };

export default async function HistoryPage({ searchParams }: PageProps<"/history">) {
  const ctx = await getCurrentContext();
  if (!ctx) redirect("/login");
  if (!ctx.space) redirect("/welcome");

  const query = await searchParams;
  const currentMonth = currentMonthIST();
  const members = await getSpaceMembers(ctx.space.id);
  const param = (key: string) => {
    const v = query[key];
    return typeof v === "string" ? v : null;
  };
  const { filters, q, fromInsights } = parseHistoryQuery(param, members, currentMonth);

  if (q) {
    const [results, t] = await Promise.all([searchHistory(ctx.space.id, q), getT()]);
    return <HistorySearchScreen t={t} paths={APP_PATHS} today={todayIST()} feed={results} q={q} family={members.length > 1} />;
  }

  const [feed, t] = await Promise.all([getHistory(ctx.space.id, filters), getT()]);
  return (
    <HistoryScreen
      t={t}
      paths={APP_PATHS}
      today={todayIST()}
      feed={feed}
      filters={filters}
      currentMonth={currentMonth}
      members={members}
      myId={ctx.user.id}
      fromInsights={fromInsights}
    />
  );
}
