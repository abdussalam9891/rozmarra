import { displayName } from "@/lib/i18n";
import { getT } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";

export type RecurringBill = {
  id: string;
  categoryId: string;
  categoryName: string;
  categoryEmoji: string;
  totalPaise: number;
  note: string | null;
  dayOfMonth: number;
  canEdit: boolean;
};

/** The space's "every month" rules, for Settings. RLS-scoped. */
export async function getRecurringBills(
  spaceId: string,
  userId: string,
  isOwner: boolean,
): Promise<RecurringBill[]> {
  const [supabase, t] = await Promise.all([createClient(), getT()]);
  const { data, error } = await supabase
    .from("recurring_bills")
    .select("id, category_id, total_paise, note, day_of_month, created_by, categories(name, emoji)")
    .eq("space_id", spaceId)
    .order("day_of_month");
  if (error || !data) return [];
  return data.map((r) => {
    const cat = r.categories as unknown as { name: string; emoji: string } | null;
    return {
      id: r.id,
      categoryId: r.category_id,
      categoryName: displayName(t, cat?.name ?? ""),
      categoryEmoji: cat?.emoji ?? "➕",
      totalPaise: r.total_paise,
      note: r.note,
      dayOfMonth: r.day_of_month,
      canEdit: isOwner || r.created_by === userId,
    };
  });
}

export type RecurringCategory = { id: string; name: string; emoji: string; isFixed: boolean };

/** Categories for the rule form: fixed ones (rent, bills, fees) first. */
export async function getRecurringCategories(spaceId: string): Promise<RecurringCategory[]> {
  const [supabase, t] = await Promise.all([createClient(), getT()]);
  const { data, error } = await supabase.rpc("space_categories", { p_space_id: spaceId });
  if (error || !data) return [];
  return data
    .map((c) => ({ id: c.id, name: displayName(t, c.name), emoji: c.emoji, isFixed: c.is_fixed }))
    .sort((a, b) => Number(b.isFixed) - Number(a.isFixed));
}
