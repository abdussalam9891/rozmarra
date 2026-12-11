// Server only (reads request cookies).
import { cache } from "react";
import { cookies } from "next/headers";
import { LANG_COOKIE, parseLang, type Lang } from "@/lib/prefs";
import { getDict, type Dict } from "./index";

/** This phone's language, from its cookie (the default when not chosen yet). */
export const getPrefs = cache(async (): Promise<{ lang: Lang; chosen: boolean }> => {
  const jar = await cookies();
  const rawLang = jar.get(LANG_COOKIE)?.value;
  return {
    lang: parseLang(rawLang),
    chosen: rawLang !== undefined,
  };
});

/** The dictionary for this request's language. */
export async function getT(): Promise<Dict> {
  return getDict((await getPrefs()).lang);
}
