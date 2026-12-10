"use client";

import { useT } from "@/components/i18n/i18n-provider";
import { cn } from "@/lib/utils";

/** "Price later" pill. Looks like a button because in the History list it is one. */
export function PriceMissingTag({ className }: { className?: string }) {
  const t = useT();
  return (
    <span
      className={cn(
        "inline-flex h-8 items-center rounded-full bg-[color-mix(in_srgb,var(--up)_10%,transparent)] px-3 text-[13px] font-semibold whitespace-nowrap text-up-ink",
        className,
      )}
    >
      {t.common.priceMissing}
    </span>
  );
}
