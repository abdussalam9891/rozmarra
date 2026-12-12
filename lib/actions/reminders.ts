"use server";

import { z } from "zod";
import { getPrefs } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";

const subSchema = z.object({
  endpoint: z.url().startsWith("https://").max(1000),
  keys: z.object({ p256dh: z.string().min(1).max(200), auth: z.string().min(1).max(100) }),
});

/**
 * Save this phone's push subscription for the signed-in user. Same phone again
 * refreshes the keys; a phone someone else used before (shared phone) becomes
 * this user's, so it never fails on the unique endpoint.
 */
export async function savePushSubscriptionAction(input: unknown): Promise<{ ok: boolean }> {
  const parsed = subSchema.safeParse(input);
  if (!parsed.success) return { ok: false };
  const [supabase, { lang }] = await Promise.all([createClient(), getPrefs()]);
  const { endpoint, keys } = parsed.data;
  const { error } = await supabase.rpc("save_push_subscription", {
    p_endpoint: endpoint,
    p_p256dh: keys.p256dh,
    p_auth: keys.auth,
    p_lang: lang,
  });
  return { ok: !error };
}

/** Turn reminders off on this phone. */
export async function removePushSubscriptionAction(endpoint: string): Promise<{ ok: boolean }> {
  if (!z.url().safeParse(endpoint).success) return { ok: false };
  const supabase = await createClient();
  const { error } = await supabase.from("push_subscriptions").delete().eq("endpoint", endpoint);
  return { ok: !error };
}
