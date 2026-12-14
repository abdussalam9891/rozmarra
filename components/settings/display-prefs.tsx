"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { notify } from "@/lib/notify";
import { useLang, useT } from "@/components/i18n/i18n-provider";
import { LangPicker } from "@/components/prefs/pickers";
import { savePrefsAction } from "@/lib/actions/prefs";
import type { Lang } from "@/lib/prefs";

/** Settings → Language. Saved on this phone; applies right away. */
export function DisplayPrefs() {
  const t = useT();
  const lang = useLang();
  const router = useRouter();
  const [, startTransition] = useTransition();

  function save(next: Lang) {
    startTransition(async () => {
      try {
        const res = await savePrefsAction({ lang: next });
        if (!res.ok) throw new Error("rejected");
        router.refresh(); // re-render everything in the new language
      } catch {
        notify.error(t.err.generic);
      }
    });
  }

  return (
    <div className="p-4">
      <LangPicker value={lang} onChange={(l) => l !== lang && save(l)} label={t.settings.language} />
    </div>
  );
}
