// Apart from lib/history.ts so Zod isn't pulled into the History feed's browser code.
import { monthFromQuery, type MonthKey } from "@/lib/dates";
import type { HistoryFilters } from "@/lib/history";
import type { SpaceMember } from "@/lib/spaces";
import { spaceIdSchema } from "@/lib/validation/spaces";

/**
 * Filters and search text from the History URL. Bad or stale params (old month
 * links, removed member) quietly fall back to defaults. `fromInsights`: opened
 * from a category bar in Insights.
 */
export function parseHistoryQuery(
  get: (key: string) => string | null,
  members: SpaceMember[],
  currentMonth: MonthKey,
): { filters: HistoryFilters; q: string | null; fromInsights: boolean } {
  const member = get("member");
  const category = get("category");
  const q = get("q")?.trim() ?? "";
  return {
    filters: {
      month: monthFromQuery(get("month"), currentMonth),
      member: member && members.some((m) => m.userId === member) ? member : null,
      category: category && spaceIdSchema.safeParse(category).success ? category : null,
    },
    q: q.length >= 2 ? q.slice(0, 60) : null,
    fromInsights: get("from") === "insights",
  };
}
