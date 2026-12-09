"use client";

import { useT } from "@/components/i18n/i18n-provider";

export function PriceMissingTag() {
  const t = useT();
  return (
    <span className="text-xs font-semibold tracking-[0.01em] text-up-ink">
      {t.common.priceMissing}
    </span>
  );
}
