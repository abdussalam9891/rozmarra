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

/** Null when not configured, so the cron route can say so instead of crashing. */
export function getCronEnv(): CronEnv | null {
  const parsed = cronSchema.safeParse({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    SUPABASE_SECRET_KEY: process.env.SUPABASE_SECRET_KEY,
    CRON_SECRET: process.env.CRON_SECRET,
  });
  return parsed.success ? parsed.data : null;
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
