"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { savePrefsAction } from "@/lib/actions/prefs";
import { getDict } from "@/lib/i18n";
import type { Lang, Theme } from "@/lib/prefs";
import { LangPicker, ThemePicker, previewTheme } from "./pickers";

/** First launch: pick language and colour. The screen switches language as you tap. */
export function StartForm({
  next,
  initialLang,
  initialTheme,
}: {
  next: string;
  initialLang: Lang;
  initialTheme: Theme;
}) {
  const [lang, setLang] = useState(initialLang);
  const [theme, setTheme] = useState(initialTheme);
  const [pending, startTransition] = useTransition();
  const t = getDict(lang);

  function go() {
    startTransition(async () => {
      try {
        await savePrefsAction({ lang, theme });
      } catch {
        // Offline: carry on; the picker shows again on the next visit.
      }
      // Full load, so the whole app renders in the chosen language and colour.
      window.location.assign(next);
    });
  }

  return (
    <div className="flex flex-col gap-8">
      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">
          {t.start.langHeading}
          {lang === "hinglish" && <span className="font-normal text-muted-foreground"> · Choose language</span>}
        </h2>
        <LangPicker value={lang} onChange={setLang} label={t.start.langHeading} />
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">{t.start.themeHeading}</h2>
        <ThemePicker
          value={theme}
          onChange={(th) => {
            setTheme(th);
            previewTheme(th);
          }}
          label={t.start.themeHeading}
          names={t.themes}
        />
      </section>

      <div className="flex flex-col gap-2">
        <Button
          type="button"
          onClick={go}
          disabled={pending}
          className="h-14 w-full rounded-xl text-lg font-semibold"
        >
          {t.start.go}
        </Button>
        <p className="text-center text-sm text-muted-foreground">{t.start.hint}</p>
      </div>
    </div>
  );
}
