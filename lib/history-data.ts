import { localiseFeed, type HistoryFeed, type HistoryFilters } from "@/lib/history";
import { storedNamesMatching } from "@/lib/i18n";
import { getT } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";

/**
 * The month's feed for the History screen, grouped and totalled in SQL. Runs under RLS.
 * Built-in category and item names come back in the user's language.
 */
export async function getHistory(spaceId: string, filters: HistoryFilters): Promise<HistoryFeed> {
  const [supabase, t] = await Promise.all([createClient(), getT()]);
  const { data, error } = await supabase.rpc("space_history", {
    p_space_id: spaceId,
    p_month: `${filters.month}-01`,
    p_member: filters.member ?? undefined,
    p_category: filters.category ?? undefined,
  });
  if (error) throw error;
  // Shape is defined by the SQL function's jsonb_build_object calls.
  return localiseFeed(t, data as unknown as HistoryFeed);
}

/**
 * Bills of all time whose note, category or an item matches `q` (max 100,
 * newest first), in the same shape as the month feed. Runs under RLS.
 */
export async function searchHistory(spaceId: string, q: string): Promise<HistoryFeed> {
  const [supabase, t] = await Promise.all([createClient(), getT()]);
  const { data, error } = await supabase.rpc("space_search", {
    p_space_id: spaceId,
    p_query: q,
    // Built-in names are stored in one language: "दूध" must still find "Milk packet".
    p_names: storedNamesMatching(q),
  });
  if (error) throw error;
  return localiseFeed(t, data as unknown as HistoryFeed);
}
