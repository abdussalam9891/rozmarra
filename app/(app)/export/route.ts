import { billsToCsv } from "@/lib/csv";
import { currentMonthIST, isMonthKey, monthKeyOf, shiftMonth, type MonthKey } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
import { getHistory } from "@/lib/history-data";
import { getT } from "@/lib/i18n/server";
import { getCurrentContext } from "@/lib/spaces";

/**
 * GET /export?month=YYYY-MM → that month's bills as a CSV download, for the
 * space the user is working in. Reads through space_history() under RLS, so
 * only a member's own space can ever come out.
 */
export async function GET(request: Request) {
  const [ctx, t] = await Promise.all([getCurrentContext(), getT()]);
  if (!ctx) return new Response(t.err.loginAgain, { status: 401 });
  if (!ctx.space) return new Response(t.err.needSpace, { status: 400 });

  const currentMonth = currentMonthIST();
  const asked = new URL(request.url).searchParams.get("month");

  // ?month=all: every month since the first bill, as a full backup.
  if (asked === "all") {
    const supabase = await createClient();
    const { data: first } = await supabase
      .from("bills")
      .select("spent_on")
      .eq("space_id", ctx.space.id)
      .is("deleted_at", null)
      .order("spent_on")
      .limit(1);
    const months: MonthKey[] = [];
    let m: MonthKey = first?.[0]?.spent_on ? monthKeyOf(first[0].spent_on) : currentMonth;
    while (m <= currentMonth && months.length < 600) {
      months.push(m);
      m = shiftMonth(m, 1);
    }
    const feeds = await Promise.all(
      months.map((month) => getHistory(ctx.space!.id, { month, member: null, category: null })),
    );
    const all = { ...feeds[0], days: feeds.flatMap((f) => f.days) };
    return csvResponse(billsToCsv(all), "rozmarra-all");
  }

  const month = asked && isMonthKey(asked) && asked <= currentMonth ? asked : currentMonth;
  const feed = await getHistory(ctx.space.id, { month, member: null, category: null });
  return csvResponse(billsToCsv(feed), `rozmarra-${month}`);
}

function csvResponse(body: string, name: string): Response {
  return new Response(body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${name}.csv"`,
      // The family's data: never keep it in a shared cache.
      "Cache-Control": "private, no-store",
    },
  });
}
