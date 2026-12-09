"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useLang, useT } from "@/components/i18n/i18n-provider";
import { LangPicker, ThemePicker, previewTheme } from "@/components/prefs/pickers";
import { savePrefsAction } from "@/lib/actions/prefs";
import type { Lang, Theme } from "@/lib/prefs";

/** Settings → Language and Colour. Saved on this phone; applies right away. */
export function DisplayPrefs({ initialTheme }: { initialTheme: Theme }) {
  const t = useT();
  const lang = useLang();
  const router = useRouter();
  const [theme, setTheme] = useState<Theme>(initialTheme);
  const [, startTransition] = useTransition();

  function save(input: { lang?: Lang; theme?: Theme }) {
    startTransition(async () => {
      try {
        const res = await savePrefsAction(input);
        if (!res.ok) throw new Error("rejected");
        router.refresh(); // re-render everything in the new language / colour
      } catch {
        toast.error(t.err.generic);
      }
    });
  }

  return (
    <div className="flex flex-col gap-5 p-4">
      <section className="flex flex-col gap-2">
        <h4 className="text-xs font-medium text-muted-foreground">{t.settings.language}</h4>
        <LangPicker
          value={lang}
          onChange={(l) => l !== lang && save({ lang: l })}
          label={t.settings.language}
        />
      </section>

      <section className="flex flex-col gap-2">
        <h4 className="text-xs font-medium text-muted-foreground">{t.settings.theme}</h4>
        <ThemePicker
          value={theme}
          onChange={(th) => {
            if (th === theme) return;
            setTheme(th);
            previewTheme(th);
            save({ theme: th });
          }}
          label={t.settings.theme}
          names={t.themes}
        />
      </section>
    </div>
  );
}
