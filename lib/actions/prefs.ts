"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { z } from "zod";
import { LANG_COOKIE, LANGS, prefCookieOptions } from "@/lib/prefs";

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
