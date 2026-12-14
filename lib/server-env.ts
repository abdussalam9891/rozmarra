// Server only: imported by the cron route, never by a client component.
import { z } from "zod";

/** What the daily cron itself needs: the secret it is called with and admin access (the purge). */
const cronSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  SUPABASE_SECRET_KEY: z.string().min(20),
  CRON_SECRET: z.string().min(16),
});

/** The daily reminder (web push) needs these as well. */
const reminderSchema = z.object({
  NEXT_PUBLIC_VAPID_PUBLIC_KEY: z.string().min(20),
  VAPID_PRIVATE_KEY: z.string().min(20),
  VAPID_SUBJECT: z.string().regex(/^(mailto:|https:\/\/)/),
});

export type CronEnv = z.infer<typeof cronSchema>;
export type ReminderEnv = z.infer<typeof reminderSchema>;

type Env = Record<string, string | undefined>;

function parseCronEnv(env: Env) {
  return cronSchema.safeParse({
    NEXT_PUBLIC_SUPABASE_URL: env.NEXT_PUBLIC_SUPABASE_URL,
    SUPABASE_SECRET_KEY: env.SUPABASE_SECRET_KEY,
    CRON_SECRET: env.CRON_SECRET,
  });
}

/** Null when not configured, so the cron route can say so instead of crashing. */
export function getCronEnv(env: Env = process.env): CronEnv | null {
  const parsed = parseCronEnv(env);
  return parsed.success ? parsed.data : null;
}

/** Names (never values) of the cron's variables that are missing or invalid. */
export function cronEnvProblems(env: Env = process.env): string[] {
  const parsed = parseCronEnv(env);
  return parsed.success ? [] : [...new Set(parsed.error.issues.map((i) => String(i.path[0])))];
}

/** Without these the daily purge (and the reminders) can't run at all. */
const BUILD_REQUIRED = ["SUPABASE_SECRET_KEY", "CRON_SECRET"];

/**
 * For `next build` (next.config.ts): a production deploy without the cron's
 * secrets must not go live, so that fails; preview and local builds only warn.
 */
export function cronEnvBuildCheck(env: Env = process.env): { level: "ok" | "warn" | "fail"; message: string | null } {
  const missing = cronEnvProblems(env).filter((k) => BUILD_REQUIRED.includes(k));
  if (missing.length === 0) return { level: "ok", message: null };
  const production = env.VERCEL_ENV === "production";
  const message =
    `${missing.join(" and ")} ${missing.length === 1 ? "is" : "are"} missing or invalid. ` +
    "The daily cron can't purge bills deleted over 30 days ago or send reminders. " +
    (production ? "Set it in Vercel → Settings → Environment Variables (Production) and redeploy." : "See .env.example.");
  return { level: production ? "fail" : "warn", message };
}

/** Null when push isn't configured: the cron still purges, it just sends no reminders. */
export function getReminderEnv(): ReminderEnv | null {
  const parsed = reminderSchema.safeParse({
    NEXT_PUBLIC_VAPID_PUBLIC_KEY: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY,
    VAPID_PRIVATE_KEY: process.env.VAPID_PRIVATE_KEY,
    VAPID_SUBJECT: process.env.VAPID_SUBJECT,
  });
  return parsed.success ? parsed.data : null;
}
