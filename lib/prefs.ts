/**
 * Per-phone display preferences: language and colour theme. Stored in cookies
 * (so the server renders the right language and colour on the first paint),
 * not in the database: each family member usually has their own phone.
 */

export const LANGS = ["hinglish", "english"] as const;
export type Lang = (typeof LANGS)[number];

/** Five clearly different colours. Old cookie values (red, teal, indigo) fall back to green. */
export const THEMES = ["green", "blue", "purple", "pink", "orange"] as const;
export type Theme = (typeof THEMES)[number];

export const DEFAULT_LANG: Lang = "hinglish";
export const DEFAULT_THEME: Theme = "green";

export const LANG_COOKIE = "rz_lang";
export const THEME_COOKIE = "rz_theme";

export const prefCookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  // Browsers cap cookie lifetime at 400 days.
  maxAge: 60 * 60 * 24 * 400,
};

/**
 * Each theme's main colour, as a hex for the browser's top bar
 * (`<meta name="theme-color">`). The CSS variables live in app/globals.css.
 * All are dark enough for white button text (contrast ≥ 4.5:1).
 */
export const THEME_HEX: Record<Theme, string> = {
  green: "#15803d",
  blue: "#1d4ed8",
  purple: "#7e22ce",
  pink: "#be185d",
  orange: "#c2410c",
};

export function isLang(value: unknown): value is Lang {
  return typeof value === "string" && (LANGS as readonly string[]).includes(value);
}

export function isTheme(value: unknown): value is Theme {
  return typeof value === "string" && (THEMES as readonly string[]).includes(value);
}

export function parseLang(value: string | null | undefined): Lang {
  return isLang(value) ? value : DEFAULT_LANG;
}

export function parseTheme(value: string | null | undefined): Theme {
  return isTheme(value) ? value : DEFAULT_THEME;
}
