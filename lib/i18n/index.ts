import type { Lang } from "@/lib/prefs";
import { english } from "./english";
import { hindi } from "./hindi";
import { hinglish, type Dict } from "./hinglish";

export type { Dict };

/** Keys of `t.err`. Validation schemas and actions use these as their messages. */
export type ErrorCode = keyof Dict["err"];

const DICTS: Record<Lang, Dict> = { hinglish, english, hindi };

export function getDict(lang: Lang): Dict {
  return DICTS[lang];
}

/** Marks a string as an error code (type-checked), for Zod messages and return values. */
export const errCode = (code: ErrorCode): ErrorCode => code;

/** The text for an error code; anything that isn't a known code is shown as is. */
export function errText(t: Dict, message: string): string {
  return Object.hasOwn(t.err, message) ? t.err[message as ErrorCode] : message;
}

/** Display name of a built-in category or item; custom names pass through. */
export function displayName(t: Dict, name: string): string {
  return Object.hasOwn(t.names, name) ? t.names[name] : name;
}

/** A built-in category or item's stored name plus its name in every language; [] for custom names. */
export function allNames(name: string): string[] {
  const translated = Object.values(DICTS)
    .filter((d) => Object.hasOwn(d.names, name))
    .map((d) => d.names[name]);
  return translated.length > 0 ? [...new Set([name, ...translated])] : [];
}

/** Stored names of built-in categories and items whose name in any language contains `query`. */
export function storedNamesMatching(query: string): string[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const found = new Set<string>();
  for (const d of Object.values(DICTS)) {
    for (const [stored, shown] of Object.entries(d.names)) {
      if (shown.toLowerCase().includes(q)) found.add(stored);
    }
  }
  return [...found];
}
