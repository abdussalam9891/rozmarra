"use client";

import { AlertTriangle } from "lucide-react";
import { useT } from "@/components/i18n/i18n-provider";
import { Button } from "@/components/ui/button";
import type { Reconciliation } from "@/lib/bill-draft";
import { formatINR } from "@/lib/money";

/** "Items ka total ₹X · Bill total ₹Y" and what to do about a mismatch. */
export function ReconciliationNote({
  rec,
  onUseItemsTotal,
}: {
  rec: Reconciliation;
  onUseItemsTotal: () => void;
}) {
  const t = useT();

  switch (rec.kind) {
    case "none":
    case "unpriced_items":
      return null;

    case "price_missing":
      return (
        <p className="rounded-[14px] bg-sunk p-3 text-[13px] text-ink-2">
          <span className="mr-1.5 text-xs font-semibold text-up-ink">{t.common.priceMissing}</span>
          {t.add.priceMissingNote}
        </p>
      );

    case "use_items_total":
      return (
        <div className="flex flex-col gap-2 rounded-[14px] bg-sunk p-3">
          <p className="text-[13px]">
            {t.add.itemsTotal(formatINR(rec.itemsTotal))} · {t.add.billTotalEmpty}
          </p>
          <Button
            type="button"
            variant="outline"
            onClick={onUseItemsTotal}
            className="h-12 rounded-full border-transparent bg-surface text-[15px]"
          >
            {t.add.useAsTotal(formatINR(rec.itemsTotal))}
          </Button>
        </div>
      );

    case "match":
      return (
        <p className="rounded-[14px] bg-sunk p-3 text-[13px] tabular-nums">
          {t.add.itemsTotal(formatINR(rec.itemsTotal))} · {t.add.billTotal(formatINR(rec.billTotal))}{" "}
          <span className="text-down-ink">✓</span>
        </p>
      );

    case "under":
      return (
        <p className="rounded-[14px] bg-sunk p-3 text-[13px] tabular-nums">
          {t.add.itemsTotal(formatINR(rec.itemsTotal))} · {t.add.billTotal(formatINR(rec.billTotal))}
          <br />
          <span className="text-ink-2">{t.add.unaccounted(formatINR(rec.unaccounted))}</span>
        </p>
      );

    case "over":
      return (
        <p className="flex gap-2 rounded-[14px] bg-[color-mix(in_srgb,var(--up)_10%,transparent)] p-3 text-[13px] text-up-ink">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>
            {t.add.itemsTotal(formatINR(rec.itemsTotal))} · {t.add.billTotal(formatINR(rec.billTotal))}
            <br />
            {t.add.excess(formatINR(rec.excess))}
          </span>
        </p>
      );
  }
}
