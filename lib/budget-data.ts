import { toBudgetData, type BudgetData } from "@/lib/budget";
import type { MonthKey } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";

/**
 * A month's budget and spending (get_budget, under RLS). Null when it can't be
 * read: the screens then simply show no budget.
 */
export async function getBudget(spaceId: string, month: MonthKey): Promise<BudgetData | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_budget", { p_space_id: spaceId, p_month: `${month}-01` });
  if (error || !data) return null;
  // Shape is defined by the SQL function's jsonb_build_object call.
  return toBudgetData(data as unknown as Parameters<typeof toBudgetData>[0]);
}

/** Does this person get budget pushes in this home? (Settings → Budget alerts.) */
export async function getMyBudgetAlerts(spaceId: string, userId: string): Promise<boolean> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("space_members")
    .select("budget_alerts")
    .eq("space_id", spaceId)
    .eq("user_id", userId)
    .maybeSingle();
  return data?.budget_alerts ?? true;
}
