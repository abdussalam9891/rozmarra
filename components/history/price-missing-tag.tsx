"use client";

import { useT } from "@/components/i18n/i18n-provider";

export function PriceMissingTag() {
  const t = useT();
  return (
    <span className="rounded-full bg-orange-100 px-2 py-0.5 text-xs font-semibold text-orange-800">
      {t.common.priceMissing}
    </span>
  );
}
