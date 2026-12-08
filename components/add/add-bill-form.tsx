"use client";

import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { UNDO_TOAST_MS } from "@/lib/toast";
import { Button } from "@/components/ui/button";
import { deleteBillAction, saveBillAction } from "@/lib/actions/bills";
import type { AddItem, AddScreenData } from "@/lib/add-data";
import {
  initialQty,
  lastPriceKey,
  linePrice,
  parseAmount,
  prefillPrice,
  reconcile,
  stepQty,
  validateDraft,
  type DateChoice,
  type DraftInitial,
  type DraftLine,
  type PaymentMode,
} from "@/lib/bill-draft";
import { todayIST, yesterdayIST } from "@/lib/dates";
import { formatINR, paiseToInputValue } from "@/lib/money";
import { queueBill, SAVE_TIMEOUT_MS, undoQueuedBill } from "@/lib/offline/client";
import { isNetworkError, withTimeout } from "@/lib/offline/queue";
import type { SaveBillInput } from "@/lib/validation/bills";
import { BillMetaRow } from "./bill-meta-row";
import { CategoryChips } from "./category-chips";
import { ItemsSection } from "./items-section";

const newId = () => crypto.randomUUID();

type Props = {
  data: AddScreenData;
  /** The space this screen shows. Saved with the bill so offline entries sync to the right place. */
  spaceId: string;
  /** Edit mode: the saved bill as a draft. Saving overwrites it (same id). */
  initial?: DraftInitial;
  /** Edit mode: where to go after saving. */
  doneHref?: string;
};

export function AddBillForm({ data, spaceId, initial, doneHref = "/history" }: Props) {
  const isEdit = initial !== undefined;
  const router = useRouter();
  // Draft id: generated up front and kept until a save succeeds, so a retry
  // after a failed request updates the same bill instead of duplicating it.
  const [billId, setBillId] = useState(() => initial?.id ?? newId());
  const [amountText, setAmountText] = useState(initial?.amountText ?? "");
  const [categoryId, setCategoryId] = useState<string | null>(initial?.categoryId ?? null);
  const [date, setDate] = useState<DateChoice>(initial?.date ?? { kind: "today" });
  const [paymentMode, setPaymentMode] = useState<PaymentMode>(initial?.paymentMode ?? "upi");
  const [note, setNote] = useState(initial?.note ?? "");
  const [noteOpen, setNoteOpen] = useState(Boolean(initial?.note));
  const [lines, setLines] = useState<DraftLine[]>(initial?.lines ?? []);
  const [itemsOpen, setItemsOpen] = useState((initial?.lines.length ?? 0) > 0);
  const [newItems, setNewItems] = useState<AddItem[]>([]);
  const [showErrors, setShowErrors] = useState(false);
  const [saving, setSaving] = useState(false);
  const amountRef = useRef<HTMLInputElement>(null);

  // Freeze the chip order from when the screen opened: after a save the server
  // re-sorts by usage, and chips moving under a thumb cause wrong taps.
  const [categoryOrder] = useState(() => data.categories.map((c) => c.id));
  const categories = useMemo(() => {
    const rank = new Map(categoryOrder.map((id, i) => [id, i]));
    return [...data.categories].sort(
      (a, b) => (rank.get(a.id) ?? Infinity) - (rank.get(b.id) ?? Infinity),
    );
  }, [data.categories, categoryOrder]);

  // Items created this session go first; the server list catches up after revalidation.
  const items = useMemo(() => {
    const known = new Set(data.items.map((i) => i.id));
    return [...newItems.filter((i) => !known.has(i.id)), ...data.items];
  }, [data.items, newItems]);
  const itemById = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);

  const amount = parseAmount(amountText);
  const reconciliation = reconcile(
    amount.paise,
    lines.map((l) => linePrice(l).paise),
  );

  function priceTextFor(itemId: string, unit: DraftLine["unit"], qty: number): string {
    const p = prefillPrice(data.lastUnitPrices[lastPriceKey(itemId, unit)], qty);
    return p === null ? "" : paiseToInputValue(p);
  }

  function tapItem(item: AddItem) {
    const existing = lines.find((l) => l.itemId === item.id);
    if (existing) {
      stepLine(item.id, 1);
      return;
    }
    const qty = initialQty(item.unit);
    setLines((ls) => [
      ...ls,
      {
        itemId: item.id,
        unit: item.unit,
        qty,
        priceText: priceTextFor(item.id, item.unit, qty),
        priceEdited: false,
      },
    ]);
    // First item picks the category if none is chosen yet.
    if (!categoryId && item.categoryId && categories.some((c) => c.id === item.categoryId)) {
      setCategoryId(item.categoryId);
    }
  }

  function stepLine(itemId: string, dir: 1 | -1) {
    setLines((ls) =>
      ls.flatMap((l) => {
        if (l.itemId !== itemId) return [l];
        const qty = stepQty(l.qty, l.unit, dir);
        if (qty === 0) return [];
        const priceText = l.priceEdited ? l.priceText : priceTextFor(l.itemId, l.unit, qty);
        return [{ ...l, qty, priceText }];
      }),
    );
  }

  function setLinePrice(itemId: string, text: string) {
    setLines((ls) =>
      ls.map((l) => (l.itemId === itemId ? { ...l, priceText: text, priceEdited: true } : l)),
    );
  }

  function reset() {
    setBillId(newId());
    setAmountText("");
    setCategoryId(null);
    setDate({ kind: "today" });
    setPaymentMode("upi");
    setNote("");
    setNoteOpen(false);
    setLines([]);
    setItemsOpen(false);
    setShowErrors(false);
    amountRef.current?.focus();
  }

  function undoOffline(id: string) {
    void undoQueuedBill(id)
      .then((ok) => (ok ? toast("Hata diya") : toast.error("Undo nahi hua. History se delete karo.")))
      .catch(() => toast.error("Undo nahi hua. Internet aane par History se delete karo."));
  }

  function undo(id: string) {
    void deleteBillAction(id)
      .then((res) => {
        if (res.ok) toast("Hata diya");
        else toast.error(res.error);
      })
      .catch(() => toast.error("Undo nahi hua. Internet check karo."));
  }

  function save(e?: React.FormEvent) {
    e?.preventDefault();
    if (saving) return;

    const problem = validateDraft({ amountText, categoryId, lines });
    if (problem) {
      setShowErrors(true);
      toast.error(problem);
      if (problem.includes("Amount")) amountRef.current?.focus();
      return;
    }

    const spentOn =
      date.kind === "today" ? todayIST() : date.kind === "yesterday" ? yesterdayIST() : date.value;
    const totalPaise = amount.paise;
    const id = billId;

    // Not a transition: a transition would keep "saving" on until the post-save
    // data refresh finishes, blocking a quick second entry.
    const input: SaveBillInput = {
      id,
      spentOn,
      totalPaise,
      categoryId: categoryId!,
      paymentMode,
      note: noteOpen ? note : null,
      items: lines.map((l) => ({
        itemId: l.itemId,
        qty: l.qty,
        unit: l.unit,
        pricePaise: linePrice(l).paise,
      })),
    };

    // New bills survive a dead network: they go to the offline queue and sync later.
    // Edits need the network (the screen came from the server anyway).
    async function saveOffline() {
      await queueBill(input, spaceId);
      toast.success(
        totalPaise === null
          ? "Offline save ho gaya · Price missing · net aate hi sync hoga"
          : `Offline save ho gaya · ${formatINR(totalPaise)} · net aate hi sync hoga`,
        { action: { label: "Undo", onClick: () => undoOffline(id) }, duration: UNDO_TOAST_MS },
      );
      reset();
    }

    setSaving(true);
    void (async () => {
      try {
        if (!isEdit && !navigator.onLine) {
          await saveOffline();
          return;
        }
        const res = await withTimeout(saveBillAction(input, spaceId), SAVE_TIMEOUT_MS);
        if (!res.ok) {
          toast.error(res.error);
          return;
        }
        if (isEdit) {
          toast.success("Update ho gaya");
          router.push(doneHref);
          return;
        }
        toast.success(
          totalPaise === null ? "✓ Added · Price missing" : `✓ Added · ${formatINR(totalPaise)}`,
          { action: { label: "Undo", onClick: () => undo(res.data.id) }, duration: UNDO_TOAST_MS },
        );
        reset();
      } catch (err) {
        if (!isEdit && isNetworkError(err, navigator.onLine)) {
          try {
            await saveOffline();
            return;
          } catch {
            // Couldn't even store it on the phone: fall through, the draft stays on screen.
          }
        }
        // The draft (and its id) is kept, so tapping Save again is safe.
        toast.error(
          isEdit
            ? "Internet nahi hai. Badlav ke liye net chahiye."
            : "Save nahi hua. Dobara try karo.",
        );
      } finally {
        setSaving(false);
      }
    })();
  }

  return (
    <form onSubmit={save} className="flex flex-1 flex-col gap-5 pt-4" noValidate>
      <div className="flex flex-col gap-1 px-4">
        <label htmlFor="amount" className="text-base font-medium text-muted-foreground">
          Kitna kharcha hua?
        </label>
        <div className="relative">
          <span
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-0 -translate-y-1/2 text-4xl font-semibold text-muted-foreground"
          >
            ₹
          </span>
          <input
            ref={amountRef}
            id="amount"
            name="amount"
            inputMode="numeric"
            autoComplete="off"
            autoFocus={!isEdit}
            enterKeyHint="done"
            placeholder="0"
            value={amountText}
            onChange={(e) => setAmountText(e.target.value)}
            aria-invalid={(showErrors && !!amount.error) || undefined}
            aria-describedby={amount.error ? "amount_error" : undefined}
            className="h-16 w-full border-b-2 border-border bg-transparent pl-9 text-5xl font-bold tabular-nums outline-none placeholder:text-muted-foreground/40 focus:border-primary aria-invalid:border-destructive"
          />
        </div>
        {amount.error && amountText.trim() !== "" && (
          <p id="amount_error" className="text-sm text-destructive">
            {amount.error}
          </p>
        )}
      </div>

      <CategoryChips
        categories={categories}
        value={categoryId}
        onChange={setCategoryId}
        invalid={showErrors && !categoryId}
      />

      <BillMetaRow
        date={date}
        onDateChange={setDate}
        paymentMode={paymentMode}
        onPaymentModeChange={setPaymentMode}
        note={note}
        onNoteChange={setNote}
        noteOpen={noteOpen}
        onNoteOpen={() => setNoteOpen(true)}
      />

      <ItemsSection
        open={itemsOpen}
        onToggle={() => setItemsOpen((o) => !o)}
        items={items}
        lines={lines}
        categoryId={categoryId}
        reconciliation={reconciliation}
        onTapItem={tapItem}
        onStep={stepLine}
        onPriceChange={setLinePrice}
        onItemCreated={(item) => {
          setNewItems((xs) => [item, ...xs]);
          // Could be an existing item (a family member added the same name just now).
          tapItem(itemById.get(item.id) ?? item);
        }}
        onUseItemsTotal={() => {
          if (reconciliation.kind === "use_items_total") {
            setAmountText(paiseToInputValue(reconciliation.itemsTotal));
          }
        }}
      />

      {/* Stays above the bottom tabs so Save is always one tap away. */}
      <div className="sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] mt-auto border-t bg-background/95 px-4 py-3 backdrop-blur">
        <Button type="submit" disabled={saving} className="h-14 w-full rounded-xl text-lg font-semibold">
          {saving ? "Save ho raha hai…" : isEdit ? "Update karo" : "Save"}
        </Button>
      </div>
    </form>
  );
}
