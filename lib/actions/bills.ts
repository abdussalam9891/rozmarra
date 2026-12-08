"use server";

import { revalidatePath } from "next/cache";
import type { AddItem } from "@/lib/add-data";
import { isUnit } from "@/lib/bill-draft";
import { getCurrentContext } from "@/lib/spaces";
import { createClient } from "@/lib/supabase/server";
import { createItemSchema, saveBillSchema, type SaveBillInput } from "@/lib/validation/bills";
import { z } from "zod";

type Result<T = undefined> = { ok: true; data: T } | { ok: false; error: string };

const GENERIC_ERROR = "Save nahi hua. Internet check karke dobara try karo.";

/** The space every write goes to: from the user's membership, never from the client. */
async function currentSpaceId(): Promise<string | null> {
  const ctx = await getCurrentContext();
  return ctx?.space?.id ?? null;
}

/**
 * Create (or, on retry with the same id, overwrite) a bill. Idempotent on
 * the client-generated id, so a double tap or a retry can't make duplicates.
 */
export async function saveBillAction(input: SaveBillInput): Promise<Result<{ id: string }>> {
  const parsed = saveBillSchema().safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const bill = parsed.data;

  const spaceId = await currentSpaceId();
  if (!spaceId) return { ok: false, error: "Dobara login karo." };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("save_bill", {
    p_id: bill.id,
    p_space_id: spaceId,
    p_spent_on: bill.spentOn,
    // The SQL parameter accepts NULL ("price missing"); the generated type can't say so.
    p_total_paise: bill.totalPaise as number,
    p_category_id: bill.categoryId,
    p_payment_mode: bill.paymentMode,
    p_note: bill.note ?? undefined,
    p_items: bill.items.map((i) => ({
      item_id: i.itemId,
      qty: i.qty,
      unit: i.unit,
      price_paise: i.pricePaise,
    })),
  });

  if (error || !data) {
    console.error("save_bill failed", error);
    return { ok: false, error: GENERIC_ERROR };
  }

  revalidatePath("/add");
  revalidatePath("/history");
  revalidatePath("/insights");
  return { ok: true, data: { id: data } };
}

/** Undo for the "✓ Added" toast: soft-deletes the bill. RLS allows only the adder or the owner. */
export async function undoAddBillAction(billId: string): Promise<Result> {
  const id = z.uuid().safeParse(billId);
  if (!id.success) return { ok: false, error: GENERIC_ERROR };

  const spaceId = await currentSpaceId();
  if (!spaceId) return { ok: false, error: "Dobara login karo." };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("bills")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", id.data)
    .eq("space_id", spaceId)
    .is("deleted_at", null)
    .select("id");

  if (error || !data?.length) return { ok: false, error: "Undo nahi hua. History se delete karo." };

  revalidatePath("/add");
  revalidatePath("/history");
  revalidatePath("/insights");
  return { ok: true, data: undefined };
}

/** "＋ Add '<text>'" in the item search: a new item for this space only. */
export async function createItemAction(input: {
  name: string;
  categoryId: string | null;
}): Promise<Result<AddItem>> {
  const parsed = createItemSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };

  const spaceId = await currentSpaceId();
  if (!spaceId) return { ok: false, error: "Dobara login karo." };

  const supabase = await createClient();
  const columns = "id, name, emoji, image_url, default_unit, category_id";

  let { data, error } = await supabase
    .from("items")
    .insert({ space_id: spaceId, name: parsed.data.name, category_id: parsed.data.categoryId })
    .select(columns)
    .single();

  // Someone in the family added the same name a moment ago: use theirs.
  if (error?.code === "23505") {
    const escaped = parsed.data.name.replace(/[\\%_]/g, (c) => `\\${c}`);
    ({ data, error } = await supabase
      .from("items")
      .select(columns)
      .eq("space_id", spaceId)
      .ilike("name", escaped)
      .single());
  }

  if (error || !data) {
    console.error("create item failed", error);
    return { ok: false, error: "Item add nahi hua. Dobara try karo." };
  }

  revalidatePath("/add");
  return {
    ok: true,
    data: {
      id: data.id,
      name: data.name,
      emoji: data.emoji,
      imageUrl: data.image_url,
      unit: isUnit(data.default_unit) ? data.default_unit : "pcs",
      categoryId: data.category_id,
    },
  };
}
