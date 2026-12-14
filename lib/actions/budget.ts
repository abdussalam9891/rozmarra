"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { errText } from "@/lib/i18n";
import { getT } from "@/lib/i18n/server";
import { getCurrentContext } from "@/lib/spaces";
import { createClient } from "@/lib/supabase/server";
import { setBudgetSchema, type SetBudgetInput } from "@/lib/validation/budget";

type Result = { ok: true } | { ok: false; error: string };

function refresh() {
  revalidatePath("/add");
  revalidatePath("/insights");
  revalidatePath("/settings");
}

/**
 * Settings → Budget: set the current home's budget from this month on, or
 * switch it off (amount null). Only the owner may: the database refuses anyone else.
 */
export async function setBudgetAction(input: SetBudgetInput): Promise<Result> {
  const t = await getT();
  const parsed = setBudgetSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: errText(t, parsed.error.issues[0].message) };

  const ctx = await getCurrentContext();
  const spaceId = ctx?.space?.id;
  if (!spaceId) return { ok: false, error: t.err.loginAgain };

  const supabase = await createClient();
  const { error } = await supabase.rpc("set_space_budget", {
    p_space_id: spaceId,
    p_include_fixed: parsed.data.includeFixed,
    ...(parsed.data.amount === null ? {} : { p_amount_paise: parsed.data.amount }),
  });
  if (error) return { ok: false, error: error.code === "42501" ? t.err.onlyOwnerAction : t.err.generic };

  refresh();
  return { ok: true };
}

/** Settings → Budget alerts: this person's budget pushes in the current home, on or off. */
export async function setBudgetAlertsAction(on: unknown): Promise<Result> {
  const t = await getT();
  const parsed = z.boolean().safeParse(on);
  if (!parsed.success) return { ok: false, error: t.err.generic };

  const ctx = await getCurrentContext();
  if (!ctx?.space) return { ok: false, error: t.err.loginAgain };

  const supabase = await createClient();
  const { error } = await supabase
    .from("space_members")
    .update({ budget_alerts: parsed.data })
    .eq("space_id", ctx.space.id)
    .eq("user_id", ctx.user.id);
  if (error) return { ok: false, error: t.err.generic };
  revalidatePath("/settings");
  return { ok: true };
}
