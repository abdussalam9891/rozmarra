import { AlertTriangle } from "lucide-react";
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
  switch (rec.kind) {
    case "none":
    case "unpriced_items":
      return null;

    case "price_missing":
      return (
        <p className="rounded-xl bg-orange-50 p-3 text-sm text-orange-800">
          <span className="mr-1.5 rounded-full bg-orange-100 px-2 py-0.5 text-xs font-semibold">
            Price missing
          </span>
          Bina amount ke save hoga. Baad mein History se amount daal sakte ho.
        </p>
      );

    case "use_items_total":
      return (
        <div className="flex flex-col gap-2 rounded-xl bg-muted p-3">
          <p className="text-sm">
            Items ka total <strong>{formatINR(rec.itemsTotal)}</strong> · Bill total khali hai
          </p>
          <Button
            type="button"
            variant="outline"
            onClick={onUseItemsTotal}
            className="h-12 rounded-lg bg-background text-base"
          >
            {formatINR(rec.itemsTotal)} ko bill total banao
          </Button>
        </div>
      );

    case "match":
      return (
        <p className="rounded-xl bg-muted p-3 text-sm">
          Items ka total {formatINR(rec.itemsTotal)} · Bill total {formatINR(rec.billTotal)} ✓
        </p>
      );

    case "under":
      return (
        <p className="rounded-xl bg-muted p-3 text-sm">
          Items ka total {formatINR(rec.itemsTotal)} · Bill total {formatINR(rec.billTotal)}
          <br />
          <span className="text-muted-foreground">
            {formatINR(rec.unaccounted)} ka hisaab items mein nahi hai (chalega)
          </span>
        </p>
      );

    case "over":
      return (
        <p className="flex gap-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>
            Items ka total {formatINR(rec.itemsTotal)} · Bill total {formatINR(rec.billTotal)}
            <br />
            Items ka total bill se {formatINR(rec.excess)} zyada hai. Check kar lo.
          </span>
        </p>
      );
  }
}
