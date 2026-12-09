import { z } from "zod";
import { errCode } from "@/lib/i18n";

/** Collapses runs of whitespace and trims. */
const clean = (s: string) => s.replace(/\s+/g, " ").trim();

export const spaceNameSchema = z
  .string()
  .transform(clean)
  .pipe(
    z
      .string()
      .min(1, errCode("spaceNameRequired"))
      .max(60, errCode("nameMax60")),
  );

export const displayNameSchema = z
  .string()
  .transform(clean)
  .pipe(
    z
      .string()
      .min(1, errCode("displayNameRequired"))
      .max(40, errCode("nameMax40")),
  );

/** Optional display name: blank means "use my Google name". */
export const optionalDisplayNameSchema = z
  .string()
  .optional()
  .transform((s) => (s ? clean(s) : ""))
  .pipe(z.string().max(40, errCode("nameMax40")))
  .transform((s) => s || undefined);

/**
 * Invite codes are 6 characters from A–Z / 2–9 (no look-alikes).
 * People paste them with spaces, dashes or lower case, so normalise first.
 */
export const inviteCodeSchema = z
  .string()
  .transform((s) => s.toUpperCase().replace(/[^A-Z0-9]/g, ""))
  .pipe(z.string().length(6, errCode("inviteCodeLength")));

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email(errCode("emailInvalid")));

/** Email login code. Supabase sends 6 digits by default (configurable up to 10). */
export const otpSchema = z
  .string()
  .transform((s) => s.replace(/\D/g, ""))
  .pipe(z.string().regex(/^\d{6,10}$/, errCode("otpInvalid")));

export const spaceIdSchema = z.uuid();
