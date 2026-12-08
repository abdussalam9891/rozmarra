"use client";

import { useState } from "react";
import Link from "next/link";
import { Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { UNDO_TOAST_MS } from "@/lib/toast";
import { ItemVisual } from "@/components/add/item-visual";
import { useT } from "@/components/i18n/i18n-provider";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { deleteBillAction, restoreBillAction } from "@/lib/actions/bills";
import { PAYMENT_LABELS, UNIT_LABELS } from "@/lib/bill-draft";
import { dayLabel, formatTimeIST, type ISODate } from "@/lib/dates";
import { firstName, type HistoryBill } from "@/lib/history";
import { formatINR } from "@/lib/money";
import { PriceMissingTag } from "./price-missing-tag";

type Props = {
  bill: HistoryBill | null;
  today: ISODate;
  backHref: string;
  onClose: () => void;
};

export function BillDetailSheet({ bill, today, backHref, onClose }: Props) {
  const [deleting, setDeleting] = useState(false);
  const t = useT();

  async function remove(b: HistoryBill) {
    setDeleting(true);
    try {
      const res = await deleteBillAction(b.id);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      onClose();
      // No "Are you sure?": the toast's Undo brings it back.
      toast(t.common.deleted, {
        action: { label: t.common.undo, onClick: () => restore(b.id) },
        duration: UNDO_TOAST_MS,
      });
    } catch {
      toast.error(t.history.deleteOffline);
    } finally {
      setDeleting(false);
    }
  }

  function restore(id: string) {
    void restoreBillAction(id)
      .then((res) => {
        if (res.ok) toast.success(t.history.restored);
        else toast.error(res.error);
      })
      .catch(() => toast.error(t.history.restoreOffline));
  }

  const itemsTotal = bill?.items.reduce((sum, i) => sum + (i.price_paise ?? 0), 0) ?? 0;

  return (
    <Sheet open={bill !== null} onOpenChange={(open) => !open && onClose()}>
      <SheetContent
        side="bottom"
        className="mx-auto max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-2xl pb-[calc(1.5rem+env(safe-area-inset-bottom))]"
      >
        {bill && (
          <>
            <SheetHeader className="pb-0">
              <SheetTitle className="flex items-center gap-2 text-2xl tabular-nums">
                {bill.total_paise === null ? <PriceMissingTag /> : formatINR(bill.total_paise)}
              </SheetTitle>
              <SheetDescription className="flex items-center gap-1.5 text-base text-foreground">
                <span aria-hidden>{bill.category_emoji}</span>
                {bill.category_name}
              </SheetDescription>
            </SheetHeader>

            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 px-4 text-base">
              <dt className="text-muted-foreground">{t.history.when}</dt>
              <dd>
                {dayLabel(bill.spent_on, today, { today: t.common.today, yesterday: t.common.yesterday })}
                <span className="text-muted-foreground">
                  {" "}
                  · {t.history.loggedAt(formatTimeIST(bill.created_at))}
                </span>
              </dd>
              <dt className="text-muted-foreground">{t.history.by}</dt>
              <dd>{firstName(bill.added_by_name, t.common.someone)}</dd>
              <dt className="text-muted-foreground">{t.history.paidVia}</dt>
              <dd>{PAYMENT_LABELS[bill.payment_mode] ?? bill.payment_mode}</dd>
              {bill.note && (
                <>
                  <dt className="text-muted-foreground">{t.history.note}</dt>
                  <dd className="break-words">{bill.note}</dd>
                </>
              )}
            </dl>

            {bill.items.length > 0 && (
              <section className="px-4">
                <h3 className="pb-1 text-sm text-muted-foreground">{t.history.items}</h3>
                <ul className="divide-y rounded-xl border">
                  {bill.items.map((i, idx) => (
                    <li key={`${i.item_id}-${idx}`} className="flex items-center gap-2 px-3 py-2">
                      <ItemVisual emoji={i.emoji} imageUrl={i.image_url} className="w-7 text-center text-xl" />
                      <span className="min-w-0 flex-1 truncate">{i.name}</span>
                      <span className="text-sm text-muted-foreground tabular-nums">
                        {i.qty} {UNIT_LABELS[i.unit] ?? i.unit}
                      </span>
                      <span className="w-16 text-right tabular-nums">
                        {i.price_paise === null ? "—" : formatINR(i.price_paise)}
                      </span>
                    </li>
                  ))}
                </ul>
                {bill.total_paise !== null && itemsTotal > 0 && itemsTotal !== bill.total_paise && (
                  <p className="pt-1 text-sm text-muted-foreground">
                    {t.add.itemsTotal(formatINR(itemsTotal))}
                  </p>
                )}
              </section>
            )}

            {bill.can_edit ? (
              <div className="grid grid-cols-2 gap-2 px-4 pt-2">
                <Link
                  href={`/history/${bill.id}/edit?back=${encodeURIComponent(backHref)}`}
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-xl border text-base font-medium active:bg-muted"
                >
                  <Pencil className="size-5" aria-hidden />
                  {bill.total_paise === null ? t.history.addAmount : t.history.edit}
                </Link>
                <Button
                  type="button"
                  variant="destructive"
                  disabled={deleting}
                  onClick={() => remove(bill)}
                  className="h-12 gap-2 rounded-xl text-base"
                >
                  <Trash2 className="size-5" aria-hidden />
                  {deleting ? t.history.deleting : t.history.delete}
                </Button>
              </div>
            ) : (
              <p className="px-4 pt-2 text-sm text-muted-foreground">
                {t.history.onlyOwner(firstName(bill.added_by_name, t.common.someone))}
              </p>
            )}
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
