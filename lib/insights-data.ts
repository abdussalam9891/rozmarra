import type { MonthKey } from "@/lib/dates";
import { displayName } from "@/lib/i18n";
import { getT } from "@/lib/i18n/server";
import type { MonthInsights } from "@/lib/insights";
import { createClient } from "@/lib/supabase/server";

/** All six Insights blocks in one SQL call (get_month_insights). Runs under RLS. */
export async function getMonthInsights(spaceId: string, month: MonthKey): Promise<MonthInsights> {
  const [supabase, t] = await Promise.all([createClient(), getT()]);
  const { data, error } = await supabase.rpc("get_month_insights", {
    p_space_id: spaceId,
    p_month: `${month}-01`,
  });
  if (error) throw error;
  // Shape is defined by the SQL function's jsonb_build_object calls.
  const raw = data as unknown as MonthInsights;
  // numeric qty comes back as a JSON number; bigint sums as numbers. Normalise defensively.
  return {
    ...raw,
    categories: raw.categories.map((c) => ({ ...c, name: displayName(t, c.name) })),
    top_items: raw.top_items.map((i) => ({ ...i, name: displayName(t, i.name), qty: Number(i.qty) })),
  };
}
