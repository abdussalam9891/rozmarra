"use client";

import { createContext, useContext } from "react";
import { getDict, type Dict } from "@/lib/i18n";
import { DEFAULT_LANG, type Lang } from "@/lib/prefs";

const LangContext = createContext<Lang>(DEFAULT_LANG);

/** Gives client components this phone's language (set once in the root layout). */
export function I18nProvider({ lang, children }: { lang: Lang; children: React.ReactNode }) {
  return <LangContext.Provider value={lang}>{children}</LangContext.Provider>;
}

export function useLang(): Lang {
  return useContext(LangContext);
}

/** The dictionary for this phone's language. */
export function useT(): Dict {
  return getDict(useLang());
}
