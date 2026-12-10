"use server";

import { z } from "zod";
import { getPrefs } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";

const subSchema = z.object({
  endpoint: z.url().startsWith("https://").max(1000),
  keys: z.object({ p256dh: z.string().min(1).max(200), auth: z.string().min(1).max(100) }),
});

/** Save this phone's push subscription for the signed-in user (RLS: own rows only). */
export async function savePushSubscriptionAction(input: unknown): Promise<{ ok: boolean }> {
  const parsed = subSchema.safeParse(input);
  if (!parsed.success) return { ok: false };
  const [supabase, { lang }] = await Promise.all([createClient(), getPrefs()]);
  const { endpoint, keys } = parsed.data;

  // Same phone again (e.g. after a reinstall): refresh the keys instead of failing.
  const { data: existing } = await supabase.from("push_subscriptions").select("id").eq("endpoint", endpoint);
  const { error } = existing?.length
    ? await supabase.from("push_subscriptions").update({ p256dh: keys.p256dh, auth: keys.auth, lang }).eq("endpoint", endpoint)
    : await supabase.from("push_subscriptions").insert({ endpoint, p256dh: keys.p256dh, auth: keys.auth, lang });
  return { ok: !error };
}

/** Turn reminders off on this phone. */
export async function removePushSubscriptionAction(endpoint: string): Promise<{ ok: boolean }> {
  if (!z.url().safeParse(endpoint).success) return { ok: false };
  const supabase = await createClient();
  const { error } = await supabase.from("push_subscriptions").delete().eq("endpoint", endpoint);
  return { ok: !error };
}
