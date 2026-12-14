import type { DeletedBill } from "@/lib/deleted-bills";
import { billTitle } from "@/lib/history";
import { displayName } from "@/lib/i18n";
import { getT } from "@/lib/i18n/server";
import { toPaise } from "@/lib/money";
import { createClient } from "@/lib/supabase/server";

/**
 * The space's bills deleted in the last 30 days, newest deletion first, from
 * space_deleted_bills() (runs under RLS). Built-in names in the user's language.
 */
export async function getDeletedBills(spaceId: string): Promise<DeletedBill[]> {
  const [supabase, t] = await Promise.all([createClient(), getT()]);
  const { data, error } = await supabase.rpc("space_deleted_bills", { p_space_id: spaceId });
  if (error) throw error;

  return (data ?? []).map((r) => {
    const categoryName = displayName(t, r.category_name);
    const items = (r.item_names ?? []).map((name) => ({ name: displayName(t, name) }));
    return {
      id: r.id,
      spentOn: r.spent_on,
      deletedAt: r.deleted_at,
      totalPaise: r.total_paise === null ? null : toPaise(r.total_paise),
      title: billTitle({ category_name: categoryName, note: r.note, items }),
      categoryName,
      categoryEmoji: r.category_emoji,
      addedByName: r.added_by_name,
      canRestore: r.can_restore === true,
    };
  });
}
