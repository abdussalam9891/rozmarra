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
        <p className="rounded-xl bg-orange-50 p-3 text-sm text-orange-800">
          <span className="mr-1.5 rounded-full bg-orange-100 px-2 py-0.5 text-xs font-semibold">
            {t.common.priceMissing}
          </span>
          {t.add.priceMissingNote}
        </p>
      );

    case "use_items_total":
      return (
        <div className="flex flex-col gap-2 rounded-xl bg-muted p-3">
          <p className="text-sm">
            {t.add.itemsTotal(formatINR(rec.itemsTotal))} · {t.add.billTotalEmpty}
          </p>
          <Button
            type="button"
            variant="outline"
            onClick={onUseItemsTotal}
            className="h-12 rounded-lg bg-background text-base"
          >
            {t.add.useAsTotal(formatINR(rec.itemsTotal))}
          </Button>
        </div>
      );

    case "match":
      return (
        <p className="rounded-xl bg-muted p-3 text-sm">
          {t.add.itemsTotal(formatINR(rec.itemsTotal))} · {t.add.billTotal(formatINR(rec.billTotal))} ✓
        </p>
      );

    case "under":
      return (
        <p className="rounded-xl bg-muted p-3 text-sm">
          {t.add.itemsTotal(formatINR(rec.itemsTotal))} · {t.add.billTotal(formatINR(rec.billTotal))}
          <br />
          <span className="text-muted-foreground">{t.add.unaccounted(formatINR(rec.unaccounted))}</span>
        </p>
      );

    case "over":
      return (
        <p className="flex gap-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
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
