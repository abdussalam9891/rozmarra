import { timingSafeEqual } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import webpush from "web-push";
import type { Database } from "@/lib/database.types";
import { runBudgetAlerts, type PushTarget } from "@/lib/budget-alerts";
import { todayIST } from "@/lib/dates";
import { purgeInBatches } from "@/lib/deleted-bills";
import { getDict } from "@/lib/i18n";
import { parseLang } from "@/lib/prefs";
import { cronEnvProblems, getCronEnv, getReminderEnv, type ReminderEnv } from "@/lib/server-env";

// The daily cron, at 20:00 IST (vercel.json). Never cached, never prerendered.
export const dynamic = "force-dynamic";
export const maxDuration = 60;

type Admin = SupabaseClient<Database>;

function authorized(header: string | null, secret: string): boolean {
  const expected = Buffer.from(`Bearer ${secret}`);
  const got = Buffer.from(header ?? "");
  return got.length === expected.length && timingSafeEqual(got, expected);
}

/**
 * The daily jobs:
 *   1. Bills deleted more than 30 days ago are removed for good, in batches.
 *   2. "Aaj ka kharcha likha?" goes to every phone whose user logged nothing
 *      today, in their language (only when push is configured). Subscriptions
 *      the push service says are gone (404/410) are deleted.
 *   3. Budget alerts (80%, 100%, pace), each once a month per home, to the
 *      members who keep them on (lib/budget-alerts.ts). Also only with push.
 * One failing doesn't stop the others.
 */
export async function GET(request: Request) {
  const env = getCronEnv();
  if (!env) {
    // A stranger calling while CRON_SECRET is set: refuse quietly, it's not the daily run.
    const secret = process.env.CRON_SECRET;
    if (secret && secret.length >= 16 && !authorized(request.headers.get("authorization"), secret)) {
      return new Response("Unauthorized", { status: 401 });
    }
    // Loud on purpose: a 500 shows as a failed run in Vercel, and this line says why.
    console.error(
      `[cron] not configured: ${cronEnvProblems().join(", ")} missing or invalid. ` +
        "Bills deleted over 30 days ago are NOT being purged and no reminders are sent.",
    );
    return new Response("Cron not configured", { status: 500 });
  }
  if (!authorized(request.headers.get("authorization"), env.CRON_SECRET)) {
    return new Response("Unauthorized", { status: 401 });
  }

  const admin = createClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SECRET_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const purge = await purgeDeleted(admin);
  const pushEnv = getReminderEnv();
  const reminders = pushEnv ? await sendReminders(admin, pushEnv) : { skipped: "push not configured" };
  const budget = pushEnv ? await sendBudgetAlerts(admin, pushEnv) : { skipped: "push not configured" };

  const failed = "error" in purge || "error" in reminders || "error" in budget;
  return Response.json({ purge, reminders, budget }, { status: failed ? 500 : 200 });
}

async function purgeDeleted(admin: Admin) {
  try {
    return await purgeInBatches(async (limit) => {
      const { data, error } = await admin.rpc("purge_deleted_bills", { p_limit: limit });
      if (error) throw error;
      return data ?? 0;
    });
  } catch (e) {
    console.error("purge_deleted_bills failed", e);
    return { error: "purge failed" };
  }
}

async function sendReminders(admin: Admin, env: ReminderEnv) {
  webpush.setVapidDetails(env.VAPID_SUBJECT, env.NEXT_PUBLIC_VAPID_PUBLIC_KEY, env.VAPID_PRIVATE_KEY);

  const { data: targets, error } = await admin.rpc("reminder_targets");
  if (error) {
    console.error("reminder_targets failed", error);
    return { error: "could not load targets" };
  }

  let sent = 0;
  const gone: string[] = [];
  // Small batches: a family app has a handful of phones, but stay polite to push services.
  for (let i = 0; i < (targets ?? []).length; i += 20) {
    const batch = targets!.slice(i, i + 20);
    await Promise.all(
      batch.map(async (s) => {
        const t = getDict(parseLang(s.lang));
        const payload = JSON.stringify({ title: t.reminders.pushTitle, body: t.reminders.pushBody, url: "/add" });
        try {
          await webpush.sendNotification(
            { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
            payload,
            { TTL: 4 * 60 * 60, urgency: "normal" },
          );
          sent++;
        } catch (e) {
          const code = (e as { statusCode?: number }).statusCode;
          if (code === 404 || code === 410) gone.push(s.id);
        }
      }),
    );
  }
  if (gone.length) await admin.from("push_subscriptions").delete().in("id", gone);

  return { targets: targets?.length ?? 0, sent, removed: gone.length };
}

/** Sends one push; false when the push service says the subscription is gone. */
async function push(s: PushTarget, payload: string): Promise<boolean> {
  try {
    await webpush.sendNotification(
      { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
      payload,
      { TTL: 4 * 60 * 60, urgency: "normal" },
    );
    return true;
  } catch (e) {
    const code = (e as { statusCode?: number }).statusCode;
    return !(code === 404 || code === 410);
  }
}

async function sendBudgetAlerts(admin: Admin, env: ReminderEnv) {
  webpush.setVapidDetails(env.VAPID_SUBJECT, env.NEXT_PUBLIC_VAPID_PUBLIC_KEY, env.VAPID_PRIVATE_KEY);
  try {
    const { homes, sent, gone } = await runBudgetAlerts(
      {
        async candidates() {
          const { data, error } = await admin.rpc("budget_alert_candidates");
          if (error) throw error;
          return data ?? [];
        },
        async claim(spaceId, month, levels) {
          const { data, error } = await admin.rpc("claim_budget_alerts", {
            p_space_id: spaceId,
            p_month: month,
            p_levels: levels,
          });
          if (error) throw error;
          return data ?? [];
        },
        async targets(spaceId) {
          const { data, error } = await admin.rpc("budget_push_targets", { p_space_id: spaceId });
          if (error) throw error;
          return data ?? [];
        },
        send: push,
      },
      todayIST(),
    );
    if (gone.length) await admin.from("push_subscriptions").delete().in("id", gone);
    return { homes, sent, removed: gone.length };
  } catch (e) {
    console.error("budget alerts failed", e);
    return { error: "budget alerts failed" };
  }
}
