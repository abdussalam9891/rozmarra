// Server only (reads request cookies).
import { cache } from "react";
import { cookies } from "next/headers";
import { LANG_COOKIE, THEME_COOKIE, parseLang, parseTheme, type Lang, type Theme } from "@/lib/prefs";
import { getDict, type Dict } from "./index";

/** This phone's language and colour, from cookies (defaults when not chosen yet). */
export const getPrefs = cache(async (): Promise<{ lang: Lang; theme: Theme; chosen: boolean }> => {
  const jar = await cookies();
  const rawLang = jar.get(LANG_COOKIE)?.value;
  return {
    lang: parseLang(rawLang),
    theme: parseTheme(jar.get(THEME_COOKIE)?.value),
    chosen: rawLang !== undefined,
  };
});

/** The dictionary for this request's language. */
export async function getT(): Promise<Dict> {
  return getDict((await getPrefs()).lang);
}
