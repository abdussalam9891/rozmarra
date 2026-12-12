"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { dayPassedThisMonth, monthStartOf, todayIST } from "@/lib/dates";
import { getT } from "@/lib/i18n/server";
import { parseRupeesToPaise } from "@/lib/money";
import { getCurrentContext } from "@/lib/spaces";
import { createClient } from "@/lib/supabase/server";

type Result<T = undefined> = { ok: true; data: T } | { ok: false; error: string };

const addSchema = z.object({
  categoryId: z.uuid(),
  amount: z.string().max(20),
  dayOfMonth: z.number().int().min(1).max(28),
  note: z.string().max(200).optional(),
  /** The day already passed this month: also add this month's ("Haan"), or start next month. */
  thisMonth: z.boolean().optional(),
});

/** New "every month" rule in the current space. Posts any bill already due right away. */
export async function addRecurringAction(input: z.input<typeof addSchema>): Promise<Result> {
  const t = await getT();
  const parsed = addSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: t.err.generic };
  const paise = parseRupeesToPaise(parsed.data.amount);
  if (paise === null || paise <= 0) return { ok: false, error: t.err.amountFormat };

  const ctx = await getCurrentContext();
  const spaceId = ctx?.space?.id;
  if (!spaceId) return { ok: false, error: t.err.loginAgain };

  const supabase = await createClient();
  const note = parsed.data.note?.replace(/\s+/g, " ").trim() || null;
  const today = todayIST();
  // Starting on the 1st makes this month's (already passed) day due now. The
  // database accepts only today or the 1st of this month.
  const fromMonthStart = parsed.data.thisMonth === true && dayPassedThisMonth(parsed.data.dayOfMonth, today);
  const { error } = await supabase.from("recurring_bills").insert({
    space_id: spaceId,
    category_id: parsed.data.categoryId,
    total_paise: paise,
    day_of_month: parsed.data.dayOfMonth,
    note,
    ...(fromMonthStart ? { starts_on: monthStartOf(today) } : {}),
  });
  if (error) return { ok: false, error: t.err.generic };

  await supabase.rpc("post_due_recurring", { p_space_id: spaceId });
  revalidatePath("/", "layout");
  return { ok: true, data: undefined };
}

/** Stop a rule. Bills it already added stay. */
export async function deleteRecurringAction(id: string): Promise<Result> {
  const t = await getT();
  if (!z.uuid().safeParse(id).success) return { ok: false, error: t.err.generic };
  const supabase = await createClient();
  const { data, error } = await supabase.from("recurring_bills").delete().eq("id", id).select("id");
  if (error) return { ok: false, error: t.err.generic };
  if (!data?.length) return { ok: false, error: t.err.onlyOwnerAction };
  revalidatePath("/", "layout");
  return { ok: true, data: undefined };
}

/** Add any recurring bills that came due. Called once a day per phone. */
export async function postDueRecurringAction(spaceId: string): Promise<number> {
  if (!z.uuid().safeParse(spaceId).success) return 0;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("post_due_recurring", { p_space_id: spaceId });
  if (error || typeof data !== "number") return 0;
  if (data > 0) revalidatePath("/", "layout");
  return data;
}
