"use client";

import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { useT } from "@/components/i18n/i18n-provider";
import { OPENED_FROM_APP_KEY } from "./settings-button";

/**
 * ← in the top bar. Opened from the header gear, it behaves like the phone's
 * back button (history back), so the screen you came from is restored as it
 * was. Opened any other way (a shared link, a fresh tab), history might lead
 * out of the app, so it goes to `fallback` instead.
 */
export function BackButton({ fallback }: { fallback: string }) {
  const t = useT();
  const router = useRouter();

  return (
    <button
      type="button"
      onClick={() => {
        let fromApp = false;
        try {
          fromApp = sessionStorage.getItem(OPENED_FROM_APP_KEY) === "1";
          sessionStorage.removeItem(OPENED_FROM_APP_KEY);
        } catch {
          // storage blocked: use the fallback
        }
        if (fromApp) router.back();
        else router.replace(fallback);
      }}
      className="group -ml-1 flex size-12 items-center justify-center rounded-full outline-none"
    >
      <span className="flex size-11 items-center justify-center rounded-full bg-sunk text-ink group-focus-visible:ring-2 group-focus-visible:ring-ring">
        <ArrowLeft className="size-5" aria-hidden />
      </span>
      <span className="sr-only">{t.common.back}</span>
    </button>
  );
}
