"use client";

import { useState, useTransition } from "react";
import { CalendarClock, Plus } from "lucide-react";
import { toast } from "sonner";
import { useT } from "@/components/i18n/i18n-provider";
import { IconBadge, SectionLabel, SettingsCard, rowClass } from "@/components/settings/settings-ui";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { addRecurringAction, deleteRecurringAction } from "@/lib/actions/recurring";
import { formatINR } from "@/lib/money";
import type { RecurringBill, RecurringCategory } from "@/lib/recurring-data";
import { cn } from "@/lib/utils";

const field =
  "h-12 w-full rounded-[14px] bg-sunk px-3.5 text-[15px] text-ink outline-none placeholder:text-ink-3 focus-visible:ring-2 focus-visible:ring-ring";

/** Settings → "Har mahine": rent, EMI, fees that add themselves on their day. */
export function RecurringSettings({
  rules,
  categories,
}: {
  rules: RecurringBill[];
  categories: RecurringCategory[];
}) {
  const t = useT();
  const [adding, setAdding] = useState(false);
  const [pending, start] = useTransition();
  const [categoryId, setCategoryId] = useState(categories[0]?.id ?? "");
  const [amount, setAmount] = useState("");
  const [day, setDay] = useState(1);
  const [note, setNote] = useState("");
  // Kept while the dialog closes, so its text doesn't vanish early.
  const [stopping, setStopping] = useState<RecurringBill | null>(null);
  const [asking, setAsking] = useState(false);

  function save() {
    start(async () => {
      const res = await addRecurringAction({ categoryId, amount, dayOfMonth: day, note });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(t.recurring.added);
      setAdding(false);
      setAmount("");
      setNote("");
    });
  }

  function remove(id: string) {
    start(async () => {
      const res = await deleteRecurringAction(id);
      if (!res.ok) toast.error(res.error);
      else toast(t.recurring.stopped);
      setAsking(false);
    });
  }

  return (
    <section>
      <SectionLabel>{t.recurring.section}</SectionLabel>
      <SettingsCard>
        {rules.map((r) => (
          <div key={r.id} className="flex min-h-[60px] items-center gap-3 px-4 py-2">
            <IconBadge>
              <span aria-hidden className="text-[16px] leading-none">{r.categoryEmoji}</span>
            </IconBadge>
            <div className="flex min-w-0 flex-1 flex-col">
              <span className="truncate text-[15px]">{r.note || r.categoryName}</span>
              <span className="text-[13px] text-ink-2">{t.recurring.every(r.dayOfMonth)}</span>
            </div>
            <span className="shrink-0 text-[15px] tabular-nums">{formatINR(r.totalPaise)}</span>
            {r.canEdit && (
              <button
                type="button"
                disabled={pending}
                onClick={() => {
                  setStopping(r);
                  setAsking(true);
                }}
                className="-mr-2 flex min-h-12 shrink-0 items-center rounded-full px-3 text-[13px] font-semibold text-danger outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
              >
                {t.recurring.stop}
              </button>
            )}
          </div>
        ))}

        {adding ? (
          <div className="flex flex-col gap-3 p-4">
            <label className="flex flex-col gap-1.5 text-[13px] text-ink-2">
              {t.recurring.what}
              <input
                className={field}
                value={note}
                maxLength={200}
                placeholder={t.recurring.notePlaceholder}
                onChange={(e) => setNote(e.target.value)}
              />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="flex flex-col gap-1.5 text-[13px] text-ink-2">
                {t.recurring.amount}
                <input
                  className={cn(field, "tabular-nums")}
                  inputMode="decimal"
                  value={amount}
                  placeholder="15000"
                  onChange={(e) => setAmount(e.target.value)}
                />
              </label>
              <label className="flex flex-col gap-1.5 text-[13px] text-ink-2">
                {t.recurring.day}
                <select
                  className={field}
                  value={day}
                  onChange={(e) => setDay(Number(e.target.value))}
                >
                  {Array.from({ length: 28 }, (_, i) => i + 1).map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <label className="flex flex-col gap-1.5 text-[13px] text-ink-2">
              {t.recurring.category}
              <select className={field} value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.emoji} {c.name}
                  </option>
                ))}
              </select>
            </label>
            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => setAdding(false)}
                className="h-12 rounded-full bg-sunk text-[15px] font-semibold text-ink outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {t.settings.confirmNo}
              </button>
              <button
                type="button"
                disabled={pending || amount.trim() === "" || !categoryId}
                onClick={save}
                className="h-12 rounded-full bg-ink text-[15px] font-semibold text-paper outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:bg-sunk disabled:text-ink-3"
              >
                {t.common.save}
              </button>
            </div>
            <p className="text-[13px] text-ink-3">{t.recurring.hint}</p>
          </div>
        ) : (
          <button type="button" onClick={() => setAdding(true)} className={rowClass}>
            <IconBadge>{rules.length ? <Plus className="size-5" aria-hidden /> : <CalendarClock className="size-5" aria-hidden />}</IconBadge>
            <span className="flex-1">{t.recurring.add}</span>
          </button>
        )}
      </SettingsCard>
      {stopping && (
        <ConfirmDialog
          open={asking}
          title={t.recurring.stopAsk}
          detail={`${stopping.note || stopping.categoryName} · ${formatINR(stopping.totalPaise)}`}
          confirmLabel={t.recurring.stopYes}
          pending={pending}
          onConfirm={() => remove(stopping.id)}
          onCancel={() => setAsking(false)}
        />
      )}
    </section>
  );
}
