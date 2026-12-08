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
 * Why a save failed. The offline sync uses this: `invalid` will never succeed
 * (drop it), `auth` and `server` might later (keep it queued).
 */
export type SaveErrorCode = "invalid" | "auth" | "server";

type SaveResult = { ok: true; data: { id: string } } | { ok: false; code: SaveErrorCode; error: string };

/** Postgres errors that mean "this bill can never be saved as is". */
function isPermanentDbError(code: string | undefined): boolean {
  if (!code) return false;
  // 22xxx bad data, 23xxx constraint (e.g. category from another space), 42501 not allowed.
  return code.startsWith("22") || code.startsWith("23") || code === "42501";
}

/**
 * Create (or, on retry with the same id, overwrite) a bill. Idempotent on
 * the client-generated id, so a double tap or a retry can't make duplicates.
 *
 * `spaceId`: the space the bill was logged in (offline entries sync later, maybe
 * after a space switch). It is only accepted if the user is a member of it,
 * and the database checks membership again (RLS) either way.
 */
export async function saveBillAction(input: SaveBillInput, spaceId?: string): Promise<SaveResult> {
  const parsed = saveBillSchema().safeParse(input);
  if (!parsed.success) return { ok: false, code: "invalid", error: parsed.error.issues[0].message };
  const bill = parsed.data;

  const ctx = await getCurrentContext();
  if (!ctx) return { ok: false, code: "auth", error: "Dobara login karo." };
  const targetSpace = spaceId ? ctx.spaces.find((s) => s.id === spaceId)?.id : ctx.space?.id;
  if (!targetSpace) {
    return spaceId
      ? { ok: false, code: "invalid", error: "Aap ab us ghar ke member nahi ho." }
      : { ok: false, code: "auth", error: "Dobara login karo." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("save_bill", {
    p_id: bill.id,
    p_space_id: targetSpace,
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
    return isPermanentDbError(error?.code)
      ? { ok: false, code: "invalid", error: "Yeh entry save nahi ho sakti (category ya item badal gaya)." }
      : { ok: false, code: "server", error: GENERIC_ERROR };
  }

  revalidatePath("/add");
  revalidatePath("/history");
  revalidatePath("/insights");
  return { ok: true, data: { id: data } };
}

/**
 * Soft delete (deleted = true) or restore (Undo). RLS lets only the adder or
 * the space owner do either; zero rows back means "not allowed" or "already done".
 */
async function setBillDeleted(billId: string, deleted: boolean): Promise<boolean> {
  const id = z.uuid().safeParse(billId);
  if (!id.success) return false;

  const spaceId = await currentSpaceId();
  if (!spaceId) return false;

  const supabase = await createClient();
  let query = supabase
    .from("bills")
    .update({ deleted_at: deleted ? new Date().toISOString() : null })
    .eq("id", id.data)
    .eq("space_id", spaceId);
  query = deleted ? query.is("deleted_at", null) : query.not("deleted_at", "is", null);
  const { data, error } = await query.select("id");

  if (error || !data?.length) return false;

  revalidatePath("/add");
  revalidatePath("/history");
  revalidatePath("/insights");
  return true;
}

/** Delete from History, and Undo for the "✓ Added" toast. */
export async function deleteBillAction(billId: string): Promise<Result> {
  return (await setBillDeleted(billId, true))
    ? { ok: true, data: undefined }
    : { ok: false, error: "Delete nahi hua. Sirf jisne add kiya ya ghar ka owner delete kar sakta hai." };
}

/** Undo for "Hata diya". */
export async function restoreBillAction(billId: string): Promise<Result> {
  return (await setBillDeleted(billId, false))
    ? { ok: true, data: undefined }
    : { ok: false, error: "Wapas nahi aaya. Dobara try karo." };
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
