import { z } from "zod";

/**
 * Public env vars (safe to expose to the browser).
 * NEXT_PUBLIC_* values are inlined at build time, so they must be referenced
 * literally (process.env.NEXT_PUBLIC_X), not via dynamic lookup.
 */
const publicEnvSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
  NEXT_PUBLIC_SITE_URL: z.url().optional(),
});

export type PublicEnv = z.infer<typeof publicEnvSchema>;

let cached: PublicEnv | null = null;

export function getPublicEnv(): PublicEnv {
  if (cached) return cached;
  const parsed = publicEnvSchema.safeParse({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL || undefined,
  });
  if (!parsed.success) {
    throw new Error(
      "Missing/invalid Supabase env vars. Copy .env.example to .env.local and fill it in.\n" +
        z.prettifyError(parsed.error),
    );
  }
  cached = parsed.data;
  return cached;
}

/**
 * Contact address shown on /privacy (server only, read at request time).
 * Null when unset or not a valid email: the page then shows a fallback line.
 */
export function getContactEmail(): string | null {
  const parsed = z.email().safeParse(process.env.CONTACT_EMAIL?.trim());
  return parsed.success ? parsed.data : null;
}

/** True when Supabase env vars are present (used to no-op the proxy during setup). */
export function hasSupabaseEnv(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  );
}
