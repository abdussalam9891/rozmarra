"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { z } from "zod";
import { LANG_COOKIE, LANGS, prefCookieOptions, THEME_COOKIE, THEMES } from "@/lib/prefs";

const prefsSchema = z.object({
  lang: z.enum(LANGS),
});

/** Saves this phone's language. Works signed in or out. */
export async function savePrefsAction(input: { lang: string }): Promise<{ ok: boolean }> {
  const parsed = prefsSchema.safeParse(input);
  if (!parsed.success) return { ok: false };

  const jar = await cookies();
  jar.set(LANG_COOKIE, parsed.data.lang, prefCookieOptions);

  revalidatePath("/", "layout");
  return { ok: true };
}

/** Keeps this phone's theme in a cookie too: Safari clears localStorage after a week away. */
export async function saveThemeAction(theme: string): Promise<{ ok: boolean }> {
  const parsed = z.enum(THEMES).safeParse(theme);
  if (!parsed.success) return { ok: false };

  const jar = await cookies();
  jar.set(THEME_COOKIE, parsed.data, prefCookieOptions);
  return { ok: true };
}
