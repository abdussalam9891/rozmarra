import type { Lang } from "@/lib/prefs";
import { english } from "./english";
import { hinglish, type Dict } from "./hinglish";

export type { Dict };

/** Keys of `t.err`. Validation schemas and actions use these as their messages. */
export type ErrorCode = keyof Dict["err"];

const DICTS: Record<Lang, Dict> = { hinglish, english };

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
