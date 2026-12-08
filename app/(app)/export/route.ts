import { billsToCsv } from "@/lib/csv";
import { currentMonthIST, isMonthKey } from "@/lib/dates";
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
  const month = asked && isMonthKey(asked) && asked <= currentMonth ? asked : currentMonth;

  const feed = await getHistory(ctx.space.id, { month, member: null, category: null });

  return new Response(billsToCsv(feed), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="rozmarra-${month}.csv"`,
      // The family's data: never keep it in a shared cache.
      "Cache-Control": "private, no-store",
    },
  });
}
