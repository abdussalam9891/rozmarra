// Server only (reads request cookies).
import { cache } from "react";
import { cookies } from "next/headers";
import { LANG_COOKIE, parseLang, parseTheme, THEME_COOKIE, type Lang, type Theme } from "@/lib/prefs";
import { getDict, type Dict } from "./index";

/** This phone's language and theme, from its cookies (the defaults when not chosen yet). */
export const getPrefs = cache(async (): Promise<{ lang: Lang; chosen: boolean; theme: Theme }> => {
  const jar = await cookies();
  const rawLang = jar.get(LANG_COOKIE)?.value;
  return {
    lang: parseLang(rawLang),
    chosen: rawLang !== undefined,
    theme: parseTheme(jar.get(THEME_COOKIE)?.value),
  };
});

/** The dictionary for this request's language. */
export async function getT(): Promise<Dict> {
  return getDict((await getPrefs()).lang);
}
