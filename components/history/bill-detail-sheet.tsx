"use client";

import { useState } from "react";
import Link from "next/link";
import { Pencil, Trash2 } from "lucide-react";
import { ItemVisual } from "@/components/add/item-visual";
import { useBackend } from "@/components/backend/backend-provider";
import { useT } from "@/components/i18n/i18n-provider";
import { CategoryIcon } from "@/components/category-icon";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { notify } from "@/lib/notify";
import { dayLabel, formatTimeIST, type ISODate } from "@/lib/dates";
import { billTitle, editBillHref, firstName, titledByNote, type HistoryBill } from "@/lib/history";
import { formatINR } from "@/lib/money";
import { takeDeletedHint } from "@/lib/toast";
import { PriceMissingTag } from "./price-missing-tag";

type Props = {
  bill: HistoryBill | null;
  today: ISODate;
  backHref: string;
  onClose: () => void;
};

export function BillDetailSheet({ bill, today, backHref, onClose }: Props) {
  const [deleting, setDeleting] = useState(false);
  const [asking, setAsking] = useState(false);
  const t = useT();
  const { paths, deleteBill, restoreBill, deletedHint } = useBackend();

  async function remove(b: HistoryBill) {
    setDeleting(true);
    try {
      const res = await deleteBill(b.id);
      if (!res.ok) {
        notify.error(res.error);
        return;
      }
      onClose();
      // Changed their mind after all: Undo brings it back.
      notify.deleted(
        t.toast.deleted,
        { label: t.common.undo, onUndo: () => restore(b.id) },
        { description: takeDeletedHint(deletedHint, t.toast.deletedHint) },
      );
    } catch {
      notify.error(t.history.deleteOffline);
    } finally {
      setDeleting(false);
      setAsking(false);
    }
  }

  function restore(id: string) {
    void restoreBill(id)
      .then((res) => {
        if (res.ok) notify.success(t.history.restored);
        else notify.error(res.error);
      })
      .catch(() => notify.error(t.history.restoreOffline));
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
              <SheetDescription className="flex items-center gap-2.5 text-base font-medium text-ink">
                <CategoryIcon emoji={bill.category_emoji} size={32} />
                <span className="min-w-0 break-words">{billTitle(bill)}</span>
              </SheetDescription>
            </SheetHeader>

            <dl className="mx-5 grid grid-cols-[auto_1fr] gap-x-4 rounded-[18px] bg-sunk/60 px-4 py-1 text-base [&>dd]:py-2.5 [&>dt]:py-2.5">
              <dt className="text-ink-2">{t.history.category}</dt>
              <dd>{bill.category_name}</dd>
              <dt className="text-ink-2">{t.history.when}</dt>
              <dd>
                {dayLabel(bill.spent_on, today, { today: t.common.today, yesterday: t.common.yesterday }, t.dates)}
                <span className="text-ink-2">
                  {" "}
                  · {t.history.loggedAt(formatTimeIST(bill.created_at))}
                </span>
              </dd>
              <dt className="text-ink-2">{t.history.by}</dt>
              <dd>{firstName(bill.added_by_name, t.common.someone)}</dd>
              <dt className="text-ink-2">{t.history.paidVia}</dt>
              <dd>{t.payment[bill.payment_mode] ?? bill.payment_mode}</dd>
              {/* Already the title when the bill has no items. */}
              {bill.note && !titledByNote(bill) && (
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
                    <li key={`${i.item_id}-${idx}`} className="flex min-h-12 items-center gap-2.5 px-3.5 py-2 text-base">
                      <ItemVisual emoji={i.emoji} imageUrl={i.image_url} className="w-7 text-center text-xl" />
                      <span className="min-w-0 flex-1 truncate">{i.name}</span>
                      <span className="text-sm text-ink-2 tabular-nums">
                        {i.qty} {t.units[i.unit] ?? i.unit}
                      </span>
                      <span className="w-16 text-right tabular-nums">
                        {i.price_paise === null ? "—" : formatINR(i.price_paise)}
                      </span>
                    </li>
                  ))}
                </ul>
                {bill.total_paise !== null && itemsTotal > 0 && itemsTotal !== bill.total_paise && (
                  <p className="px-1 pt-2 text-sm text-ink-2 tabular-nums">
                    {t.add.itemsTotal(formatINR(itemsTotal))}
                  </p>
                )}
              </section>
            )}

            {bill.can_edit ? (
              <div className="grid grid-cols-2 gap-2 px-5 pt-2">
                <Link
                  href={editBillHref(bill.id, backHref, bill.total_paise === null, paths.history)}
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-ink text-base font-semibold text-paper outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
                >
                  <Pencil className="size-[18px]" aria-hidden />
                  {bill.total_paise === null ? t.history.addAmount : t.history.edit}
                </Link>
                {/* Destructive: danger text on a faint tint. Asks first. */}
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => setAsking(true)}
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-[color-mix(in_srgb,var(--danger)_8%,transparent)] text-base font-semibold text-danger outline-none focus-visible:ring-2 focus-visible:ring-danger disabled:text-ink-3"
                >
                  <Trash2 className="size-[18px]" aria-hidden />
                  {t.history.delete}
                </button>
                <ConfirmDialog
                  open={asking}
                  title={t.common.deleteAsk}
                  detail={`${billTitle(bill)} · ${bill.total_paise === null ? t.common.priceMissing : formatINR(bill.total_paise)}`}
                  confirmLabel={deleting ? t.history.deleting : t.common.deleteYes}
                  pending={deleting}
                  onConfirm={() => void remove(bill)}
                  onCancel={() => setAsking(false)}
                />
              </div>
            ) : (
              <p className="px-5 pt-2 text-sm text-ink-2">
                {t.history.onlyOwner(firstName(bill.added_by_name, t.common.someone))}
              </p>
            )}
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
