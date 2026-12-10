"use client";

import { useEffect } from "react";
import { useT } from "@/components/i18n/i18n-provider";
import { logAppErrorAction } from "@/lib/actions/spaces";

/** A screen crashed: report it (so it shows up in the errors table) and offer a retry. */
export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const t = useT();
  useEffect(() => {
    void logAppErrorAction("screen", `${error.digest ?? ""} ${error.message}`.trim());
  }, [error]);

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-start gap-4 px-5 pt-10">
      <p className="font-display text-[28px] leading-tight">{t.err.screenTitle}</p>
      <p className="text-[15px] text-ink-2">{t.err.generic}</p>
      <button
        type="button"
        onClick={reset}
        className="h-12 rounded-full bg-ink px-6 text-[15px] font-semibold text-paper outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {t.err.retry}
      </button>
    </main>
  );
}
