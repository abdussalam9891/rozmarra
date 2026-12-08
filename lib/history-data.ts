import type { HistoryFeed, HistoryFilters } from "@/lib/history";
import { createClient } from "@/lib/supabase/server";

/** The month's feed for the History screen, grouped and totalled in SQL. Runs under RLS. */
export async function getHistory(spaceId: string, filters: HistoryFilters): Promise<HistoryFeed> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("space_history", {
    p_space_id: spaceId,
    p_month: `${filters.month}-01`,
    p_member: filters.member ?? undefined,
    p_category: filters.category ?? undefined,
  });
  if (error) throw error;
  // Shape is defined by the SQL function's jsonb_build_object calls.
  return data as unknown as HistoryFeed;
}
