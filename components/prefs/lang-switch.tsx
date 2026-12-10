"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { useLang } from "@/components/i18n/i18n-provider";
import { savePrefsAction } from "@/lib/actions/prefs";

/**
 * Small "English / Hinglish" switch on the login screen. Hinglish is the
 * default, so nobody has to pass a language screen before their first expense.
 */
export function LangSwitch() {
  const lang = useLang();
  const router = useRouter();
  const [pending, start] = useTransition();
  const other = lang === "hinglish" ? "english" : "hinglish";
  const label = other === "english" ? "Use English" : "Hinglish mein dekho";

  return (
    <button
      type="button"
      disabled={pending}
      onClick={() =>
        start(async () => {
          await savePrefsAction({ lang: other });
          router.refresh();
        })
      }
      className="mx-auto flex min-h-12 items-center rounded-full px-4 text-[13px] font-medium text-ink-2 underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
    >
      {label}
    </button>
  );
}
