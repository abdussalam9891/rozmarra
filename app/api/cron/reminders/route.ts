import { timingSafeEqual } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import webpush from "web-push";
import type { Database } from "@/lib/database.types";
import { getDict } from "@/lib/i18n";
import { parseLang } from "@/lib/prefs";
import { getReminderEnv } from "@/lib/server-env";

// Runs on Vercel Cron at 20:00 IST (vercel.json). Never cached, never prerendered.
export const dynamic = "force-dynamic";
export const maxDuration = 60;

function authorized(header: string | null, secret: string): boolean {
  const expected = Buffer.from(`Bearer ${secret}`);
  const got = Buffer.from(header ?? "");
  return got.length === expected.length && timingSafeEqual(got, expected);
}

/**
 * Sends "Aaj ka kharcha likha?" to every phone whose user logged nothing
 * today, in their language. Subscriptions the push service says are gone
 * (404/410) are deleted.
 */
export async function GET(request: Request) {
  const env = getReminderEnv();
  if (!env) return new Response("Reminders not configured", { status: 503 });
  if (!authorized(request.headers.get("authorization"), env.CRON_SECRET)) {
    return new Response("Unauthorized", { status: 401 });
  }

  webpush.setVapidDetails(env.VAPID_SUBJECT, env.NEXT_PUBLIC_VAPID_PUBLIC_KEY, env.VAPID_PRIVATE_KEY);
  const admin = createClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SECRET_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: targets, error } = await admin.rpc("reminder_targets");
  if (error) return new Response("Could not load targets", { status: 500 });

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

  return Response.json({ targets: targets?.length ?? 0, sent, removed: gone.length });
}
