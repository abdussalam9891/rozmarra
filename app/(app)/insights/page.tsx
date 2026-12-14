import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { InsightsScreen } from "@/components/insights/insights-screen";
import { currentMonthIST, monthFromQuery } from "@/lib/dates";
import { getBudget } from "@/lib/budget-data";
import { getT } from "@/lib/i18n/server";
import { getMonthInsights } from "@/lib/insights-data";
import { APP_PATHS } from "@/lib/paths";
import { getCurrentContext } from "@/lib/spaces";

export const metadata: Metadata = { title: "Insights · Rozmarra" };

export default async function InsightsPage({ searchParams }: PageProps<"/insights">) {
  const ctx = await getCurrentContext();
  if (!ctx) redirect("/login");
  if (!ctx.space) redirect("/welcome");

  const query = await searchParams;
  const currentMonth = currentMonthIST();
  const month = monthFromQuery(typeof query.month === "string" ? query.month : null, currentMonth);

  const [data, t, budget] = await Promise.all([
    getMonthInsights(ctx.space.id, month),
    getT(),
    getBudget(ctx.space.id, month),
  ]);

  return (
    <InsightsScreen
      t={t}
      paths={APP_PATHS}
      data={data}
      budget={budget}
      month={month}
      currentMonth={currentMonth}
      spaceName={ctx.space.name}
      myId={ctx.user.id}
    />
  );
}
