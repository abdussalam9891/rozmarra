import type { StoredBill } from "@/lib/bill-draft";
import { createClient } from "@/lib/supabase/server";

export type EditableBill = StoredBill & { added_by: string | null };

/** One live (not deleted) bill of this space with its items, or null. Runs under RLS. */
export async function getBill(spaceId: string, billId: string): Promise<EditableBill | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("bills")
    .select(
      "id, spent_on, total_paise, category_id, payment_mode, note, added_by, bill_items(item_id, qty, unit, price_paise, created_at)",
    )
    .eq("id", billId)
    .eq("space_id", spaceId)
    .is("deleted_at", null)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;

  const items = [...data.bill_items]
    .sort((a, b) => a.created_at.localeCompare(b.created_at))
    .map((i) => ({
      item_id: i.item_id,
      qty: Number(i.qty),
      unit: i.unit,
      price_paise: i.price_paise === null ? null : Number(i.price_paise),
    }));

  return {
    id: data.id,
    spent_on: data.spent_on,
    total_paise: data.total_paise === null ? null : Number(data.total_paise),
    category_id: data.category_id,
    payment_mode: data.payment_mode,
    note: data.note,
    added_by: data.added_by,
    items,
  };
}
