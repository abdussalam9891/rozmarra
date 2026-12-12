"use client";

import { useState } from "react";
import { X } from "lucide-react";
import { useT } from "@/components/i18n/i18n-provider";
import { DEMO_BANNER_COOKIE } from "@/lib/demo/banner";

/** One line: what the demo is. × closes it for this browser. */
export function DemoBanner() {
  const t = useT();
  const [shown, setShown] = useState(true);
  if (!shown) return null;
  return (
    <div className="mx-auto -mt-2 mb-1 flex w-full max-w-md items-center gap-1 pl-5 pr-2">
      <p className="min-w-0 flex-1 truncate text-sm text-ink-2">{t.demo.banner}</p>
      <button
        type="button"
        onClick={() => {
          document.cookie = `${DEMO_BANNER_COOKIE}=0; path=/; max-age=31536000; samesite=lax`;
          setShown(false);
        }}
        aria-label={t.demo.dismiss}
        className="flex size-11 shrink-0 items-center justify-center rounded-full text-ink-2 outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <X className="size-4" aria-hidden />
      </button>
    </div>
  );
}
