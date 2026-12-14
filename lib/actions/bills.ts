"use server";

import { revalidatePath } from "next/cache";
import type { AddItem } from "@/lib/add-data";
import { isUnit } from "@/lib/bill-draft";
import { displayName, errText, type Dict } from "@/lib/i18n";
import { getT } from "@/lib/i18n/server";
import { getCurrentContext } from "@/lib/spaces";
import { createClient } from "@/lib/supabase/server";
import { createItemSchema, saveBillSchema, type SaveBillInput } from "@/lib/validation/bills";
import { z } from "zod";

type Result<T = undefined> = { ok: true; data: T } | { ok: false; error: string };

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
 * An auto-added recurring bill edited into another month: the database refuses
 * it and names the rule in DETAIL. Says which rule ("Flat rent"), or null if
 * that isn't the error.
 */
async function autoBillMonthError(
  t: Dict,
  supabase: Awaited<ReturnType<typeof createClient>>,
  error: { message?: string; details?: string } | null,
): Promise<string | null> {
  if (!error?.message?.includes("auto bill cannot move to another month")) return null;
  const rule = z.uuid().safeParse(error.details);
  const { data } = rule.success
    ? await supabase.from("recurring_bills").select("note, categories(name)").eq("id", rule.data).maybeSingle()
    : { data: null };
  const name = data?.note || (data?.categories ? displayName(t, data.categories.name) : null);
  return t.recurring.cantMoveMonth(name ?? t.recurring.section);
}

/**
 * Create (or, on retry with the same id, overwrite) a bill. Idempotent on
 * the client-generated id, so a double tap or a retry can't make duplicates.
 *
 * `spaceId`: the space the bill was logged in (offline entries sync later, maybe
 * after a space switch). It is only accepted if the user is a member of it,
 * and the database checks membership again (RLS) either way.
 *
 * `insertOnly` (offline-queue replays): if the bill is already on the server,
 * leave it exactly as it is there (it may have been edited or deleted since).
 */
export async function saveBillAction(
  input: SaveBillInput,
  spaceId?: string,
  options?: { insertOnly?: boolean },
): Promise<SaveResult> {
  const t = await getT();
  const parsed = saveBillSchema().safeParse(input);
  if (!parsed.success) {
    return { ok: false, code: "invalid", error: errText(t, parsed.error.issues[0].message) };
  }
  const bill = parsed.data;

  const ctx = await getCurrentContext();
  if (!ctx) return { ok: false, code: "auth", error: t.err.loginAgain };
  const targetSpace = spaceId ? ctx.spaces.find((s) => s.id === spaceId)?.id : ctx.space?.id;
  if (!targetSpace) {
    return spaceId
      ? { ok: false, code: "invalid", error: t.err.notMemberAnymore }
      : { ok: false, code: "auth", error: t.err.loginAgain };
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
    p_insert_only: options?.insertOnly === true,
  });

  const autoBill = await autoBillMonthError(t, supabase, error);
  if (autoBill) return { ok: false, code: "invalid", error: autoBill };

  if (error || !data) {
    console.error("save_bill failed", error);
    return isPermanentDbError(error?.code)
      ? { ok: false, code: "invalid", error: t.err.cannotSave }
      : { ok: false, code: "server", error: t.err.saveGeneric };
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
async function setBillDeleted(billId: string, deleted: boolean, inSpace?: string): Promise<boolean> {
  const id = z.uuid().safeParse(billId);
  if (!id.success) return false;

  const spaceId = inSpace ?? (await currentSpaceId());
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
  revalidatePath("/settings/deleted");
  return true;
}

/** Delete from History, and Undo for the "✓ Added" toast. */
export async function deleteBillAction(billId: string): Promise<Result> {
  return (await setBillDeleted(billId, true))
    ? { ok: true, data: undefined }
    : { ok: false, error: (await getT()).err.deleteNotAllowed };
}

/**
 * Undo of an offline-queued bill whose first save may have reached the server
 * (it timed out). Makes sure the row exists (insert-only, so nothing on the
 * server is overwritten), then soft-deletes it. A first save that lands even
 * later only updates a deleted row, so the Undo can't be lost. Safe to repeat.
 */
export async function discardBillAction(input: SaveBillInput, spaceId: string): Promise<SaveResult> {
  const saved = await saveBillAction(input, spaceId, { insertOnly: true });
  if (!saved.ok) return saved;
  // False also when it was already deleted: either way it is gone now.
  await setBillDeleted(saved.data.id, true, spaceId);
  return saved;
}

/** Undo for "Hata diya", and "Wapas laao" in Settings → Recently deleted. */
export async function restoreBillAction(billId: string): Promise<Result> {
  return (await setBillDeleted(billId, false))
    ? { ok: true, data: undefined }
    : { ok: false, error: (await getT()).err.restoreFailed };
}

/** "＋ Add '<text>'" in the item search: a new item for this space only. */
export async function createItemAction(input: {
  name: string;
  categoryId: string | null;
}): Promise<Result<AddItem>> {
  const t = await getT();
  const parsed = createItemSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: errText(t, parsed.error.issues[0].message) };

  const spaceId = await currentSpaceId();
  if (!spaceId) return { ok: false, error: t.err.loginAgain };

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
    return { ok: false, error: t.err.itemAddFailed };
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
