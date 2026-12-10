"use client";

import { useState, useTransition } from "react";
import { savePrefsAction } from "@/lib/actions/prefs";
import { getDict } from "@/lib/i18n";
import { LANG_TAGS, type Lang } from "@/lib/prefs";
import { LangPicker } from "./pickers";

/**
 * First launch: pick the language. The screen switches language as you tap.
 * Colour stays the default green; it can be changed later in Settings.
 */
export function StartForm({
  next,
  initialLang,
}: {
  next: string;
  initialLang: Lang;
}) {
  const [lang, setLang] = useState(initialLang);
  const [pending, startTransition] = useTransition();
  const t = getDict(lang);

  function go() {
    startTransition(async () => {
      try {
        await savePrefsAction({ lang });
      } catch {
        // Offline: carry on; the picker shows again on the next visit.
      }
      // Full load, so the whole app renders in the chosen language.
      window.location.assign(next);
    });
  }

  return (
    <div lang={LANG_TAGS[lang]} className="rz-enter rz-enter-2 flex flex-1 flex-col gap-8">
      <section className="flex flex-col gap-3">
        <h2 className="text-[17px] font-semibold">
          {t.start.langHeading}
          {lang !== "english" && <span className="font-normal text-ink-2"> · Choose language</span>}
        </h2>
        <LangPicker value={lang} onChange={setLang} label={t.start.langHeading} />
      </section>

      {/* Low on the screen, where the thumb is. */}
      <div className="mt-auto flex flex-col gap-3">
        <button
          type="button"
          onClick={go}
          disabled={pending}
          className="flex h-14 w-full items-center justify-center rounded-full bg-ink text-[17px] font-semibold text-paper outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:bg-sunk disabled:text-ink-3"
        >
          {t.start.go}
        </button>
        <p className="text-[13px] text-ink-2">{t.start.hint}</p>
      </div>
    </div>
  );
}
