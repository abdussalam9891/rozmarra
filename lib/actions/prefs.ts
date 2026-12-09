"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { z } from "zod";
import { LANG_COOKIE, LANGS, THEME_COOKIE, THEMES, prefCookieOptions } from "@/lib/prefs";

const prefsSchema = z.object({
  lang: z.enum(LANGS).optional(),
  theme: z.enum(THEMES).optional(),
});

/** Saves this phone's language and/or colour. Works signed in or out. */
export async function savePrefsAction(input: { lang?: string; theme?: string }): Promise<{ ok: boolean }> {
  const parsed = prefsSchema.safeParse(input);
  if (!parsed.success) return { ok: false };

  const jar = await cookies();
  if (parsed.data.lang) jar.set(LANG_COOKIE, parsed.data.lang, prefCookieOptions);
  if (parsed.data.theme) jar.set(THEME_COOKIE, parsed.data.theme, prefCookieOptions);

  revalidatePath("/", "layout");
  return { ok: true };
}
