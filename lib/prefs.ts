/**
 * Per-phone display preference: the language. Stored in a cookie (so the server
 * renders the right language on the first paint), not in the database: each
 * family member usually has their own phone.
 */

export const LANGS = ["hinglish", "english", "hindi"] as const;
export type Lang = (typeof LANGS)[number];

/** Each language's own name, so people find theirs whatever the app is showing. */
export const LANG_NAMES: Record<Lang, string> = {
  hinglish: "Hinglish",
  english: "English",
  hindi: "हिन्दी",
};

/** HTML `lang` values. The browser picks fonts by these, and globals.css its line heights. */
export const LANG_TAGS: Record<Lang, string> = {
  hinglish: "en-IN",
  english: "en-IN",
  hindi: "hi-IN",
};

export const DEFAULT_LANG: Lang = "english";

export const LANG_COOKIE = "rz_lang";

export const prefCookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  // Browsers cap cookie lifetime at 400 days.
  maxAge: 60 * 60 * 24 * 400,
};

export function isLang(value: unknown): value is Lang {
  return typeof value === "string" && (LANGS as readonly string[]).includes(value);
}

export function parseLang(value: string | null | undefined): Lang {
  return isLang(value) ? value : DEFAULT_LANG;
}
