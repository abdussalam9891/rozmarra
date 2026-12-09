"use client";

import { useState } from "react";
import Link from "next/link";
import { Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { UNDO_TOAST_MS } from "@/lib/toast";
import { ItemVisual } from "@/components/add/item-visual";
import { useT } from "@/components/i18n/i18n-provider";
import { CategoryIcon } from "@/components/category-icon";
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
        className="mx-auto max-h-[90dvh] w-full max-w-md overflow-y-auto pb-[calc(1.5rem+env(safe-area-inset-bottom))]"
      >
        {bill && (
          <>
            <SheetHeader className="gap-2 px-5 pt-4 pb-0">
              <SheetTitle className="font-display text-[40px] font-normal tabular-nums">
                {bill.total_paise === null ? (
                  <PriceMissingTag />
                ) : (
                  <>
                    <span className="rupee">₹</span>
                    {formatINR(bill.total_paise).replace("₹", "")}
                  </>
                )}
              </SheetTitle>
              <SheetDescription className="flex items-center gap-2.5 text-[15px] font-medium text-ink">
                <CategoryIcon emoji={bill.category_emoji} size={32} />
                {bill.category_name}
              </SheetDescription>
            </SheetHeader>

            <dl className="mx-5 grid grid-cols-[auto_1fr] gap-x-4 rounded-[18px] bg-sunk/60 px-4 py-1 text-[15px] [&>dd]:py-2.5 [&>dt]:py-2.5">
              <dt className="text-ink-2">{t.history.when}</dt>
              <dd>
                {dayLabel(bill.spent_on, today, { today: t.common.today, yesterday: t.common.yesterday })}
                <span className="text-ink-2">
                  {" "}
                  · {t.history.loggedAt(formatTimeIST(bill.created_at))}
                </span>
              </dd>
              <dt className="text-ink-2">{t.history.by}</dt>
              <dd>{firstName(bill.added_by_name, t.common.someone)}</dd>
              <dt className="text-ink-2">{t.history.paidVia}</dt>
              <dd>{PAYMENT_LABELS[bill.payment_mode] ?? bill.payment_mode}</dd>
              {bill.note && (
                <>
                  <dt className="text-ink-2">{t.history.note}</dt>
                  <dd className="break-words">{bill.note}</dd>
                </>
              )}
            </dl>

            {bill.items.length > 0 && (
              <section className="px-5">
                <h3 className="eyebrow px-1 pb-2.5">{t.history.items}</h3>
                <ul className="divide-y divide-line rounded-[18px] bg-sunk/60">
                  {bill.items.map((i, idx) => (
                    <li key={`${i.item_id}-${idx}`} className="flex min-h-12 items-center gap-2.5 px-3.5 py-2 text-[15px]">
                      <ItemVisual emoji={i.emoji} imageUrl={i.image_url} className="w-7 text-center text-xl" />
                      <span className="min-w-0 flex-1 truncate">{i.name}</span>
                      <span className="text-[13px] text-ink-2 tabular-nums">
                        {i.qty} {UNIT_LABELS[i.unit] ?? i.unit}
                      </span>
                      <span className="w-16 text-right tabular-nums">
                        {i.price_paise === null ? "—" : formatINR(i.price_paise)}
                      </span>
                    </li>
                  ))}
                </ul>
                {bill.total_paise !== null && itemsTotal > 0 && itemsTotal !== bill.total_paise && (
                  <p className="px-1 pt-2 text-[13px] text-ink-2 tabular-nums">
                    {t.add.itemsTotal(formatINR(itemsTotal))}
                  </p>
                )}
              </section>
            )}

            {bill.can_edit ? (
              <div className="grid grid-cols-2 gap-2 px-5 pt-2">
                <Link
                  href={`/history/${bill.id}/edit?back=${encodeURIComponent(backHref)}`}
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-ink text-[15px] font-semibold text-paper outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
                >
                  <Pencil className="size-[18px]" aria-hidden />
                  {bill.total_paise === null ? t.history.addAmount : t.history.edit}
                </Link>
                {/* Destructive: danger text on a faint tint. No "Are you sure?": the toast has Undo. */}
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => remove(bill)}
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-[color-mix(in_srgb,var(--danger)_8%,transparent)] text-[15px] font-semibold text-danger outline-none focus-visible:ring-2 focus-visible:ring-danger disabled:text-ink-3"
                >
                  <Trash2 className="size-[18px]" aria-hidden />
                  {deleting ? t.history.deleting : t.history.delete}
                </button>
              </div>
            ) : (
              <p className="px-5 pt-2 text-[13px] text-ink-2">
                {t.history.onlyOwner(firstName(bill.added_by_name, t.common.someone))}
              </p>
            )}
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
