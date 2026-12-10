"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { UNDO_TOAST_MS } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { Check } from "lucide-react";
import { useBackend } from "@/components/backend/backend-provider";
import { useT } from "@/components/i18n/i18n-provider";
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
import { shouldShowFamilyCard } from "@/lib/family-card";
import { formatINR, paiseToInputValue } from "@/lib/money";
import { isNetworkError, SAVE_TIMEOUT_MS, withTimeout } from "@/lib/offline/queue";
import type { SaveBillInput } from "@/lib/validation/bills";
import { AmountField } from "./amount-field";
import { BillMetaRow } from "./bill-meta-row";
import { CategoryChips } from "./category-chips";
import { FamilyCard } from "./family-card";
import { ItemsSection } from "./items-section";
import { OtherCategoryField } from "./other-category-field";

const newId = () => crypto.randomUUID();

type Props = {
  data: AddScreenData;
  /** The space this screen shows. Saved with the bill so offline entries sync to the right place. */
  spaceId: string;
  /** Edit mode: the saved bill as a draft. Saving overwrites it (same id). */
  initial?: DraftInitial;
  /** Edit mode: where to go after saving. */
  doneHref?: string;
  /** Today's total so far, so a save can say "Aaj ka total ₹340". */
  todayPaise?: number;
  /** No bill in this space yet: show a one-line example under the amount. */
  firstRun?: boolean;
  /** Edit mode: open with the cursor in the amount (from a "price later" tag). */
  focusAmount?: boolean;
  /** Only while the home has no expense yet: what the one-time family card needs. */
  family?: { memberCount: number; spaceName: string; inviteCode: string };
};

export function AddBillForm({
  data,
  spaceId,
  initial,
  doneHref = "/history",
  todayPaise = 0,
  firstRun = false,
  focusAmount = false,
  family,
}: Props) {
  const isEdit = initial !== undefined;
  const router = useRouter();
  const t = useT();
  const backend = useBackend();
  // Draft id: generated up front and kept until a save succeeds, so a retry
  // after a failed request updates the same bill instead of duplicating it.
  const [billId, setBillId] = useState(() => initial?.id ?? newId());
  const [amountText, setAmountText] = useState(initial?.amountText ?? "");
  const [categoryId, setCategoryId] = useState<string | null>(initial?.categoryId ?? null);
  const [date, setDate] = useState<DateChoice>(initial?.date ?? { kind: "today" });
  const [paymentMode, setPaymentMode] = useState<PaymentMode>(initial?.paymentMode ?? "upi");
  const [note, setNote] = useState(initial?.note ?? "");
  const [noteOpen, setNoteOpen] = useState(Boolean(initial?.note));
  // "Other" picked: the note is asked for right under the tiles, as "what was it?".
  // "saved" = an Other bill opened in Edit: shown, but the cursor isn't moved there.
  const [askOther, setAskOther] = useState<"no" | "tapped" | "saved">(() =>
    initial?.lines.length === 0 &&
    data.categories.some((c) => c.isOther && c.id === initial.categoryId)
      ? "saved"
      : "no",
  );
  const [lines, setLines] = useState<DraftLine[]>(initial?.lines ?? []);
  const [itemsOpen, setItemsOpen] = useState((initial?.lines.length ?? 0) > 0);
  const [newItems, setNewItems] = useState<AddItem[]>([]);
  const [showErrors, setShowErrors] = useState(false);
  // Times Save was tapped without a category; every one brings the tiles back into view.
  const [categoryMissing, setCategoryMissing] = useState(0);
  const categoryRef = useRef<HTMLFieldSetElement>(null);
  const [saving, setSaving] = useState(false);
  // Save button shows "✓ Added" with a gold coin for a moment after a save.
  const [justSaved, setJustSaved] = useState(0);
  const amountRef = useRef<HTMLInputElement>(null);
  // Running total for today: starts from the server's figure, moves with saves and undos.
  const [todayTotal, setTodayTotal] = useState(todayPaise);
  const [showHint, setShowHint] = useState(firstRun && !isEdit);
  // Kept in state: after the first save the server stops sending `family`.
  const [familyCard, setFamilyCard] = useState<Props["family"] | null>(null);
  const familyDue = useRef<Props["family"] | null>(null);
  const lastSaved = useRef("");

  useEffect(() => {
    const tiles = categoryRef.current;
    if (!categoryMissing || !tiles) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    tiles.scrollIntoView({ block: "nearest", behavior: still ? "auto" : "smooth" });
    tiles.focus({ preventScroll: true });
  }, [categoryMissing]);

  useEffect(() => {
    if (!justSaved) return;
    const id = setTimeout(() => setJustSaved(0), 1400);
    return () => clearTimeout(id);
  }, [justSaved]);

  function pickCategory(id: string) {
    setCategoryId(id);
    if (data.categories.some((c) => c.isOther && c.id === id)) {
      setAskOther("tapped");
    } else if (askOther !== "no") {
      setAskOther("no");
      // What was typed isn't lost: it stays as an ordinary note.
      setNoteOpen(note.trim() !== "");
    }
  }

  function celebrate() {
    setJustSaved(Date.now());
    try {
      navigator.vibrate?.(8);
    } catch {
      // not supported: fine
    }
  }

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
    setAskOther("no");
    setLines([]);
    setItemsOpen(false);
    setShowErrors(false);
    setCategoryMissing(0);
    amountRef.current?.focus();
  }

  function undoOffline(id: string) {
    void backend.offline
      ?.undo(id)
      .then((ok) => (ok ? toast(t.common.deleted) : toast.error(t.add.undoFailed)))
      .catch(() => toast.error(t.add.undoFailedOffline));
  }

  function undo(id: string) {
    void backend
      .deleteBill(id)
      .then((res) => {
        if (res.ok) toast(t.common.deleted);
        else toast.error(res.error);
      })
      .catch(() => toast.error(t.add.undoFailedNet));
  }

  /**
   * The family card pushes Save up, to where the Undo toast floats. So the card
   * waits until the newest toast is gone and steps aside for the next one.
   */
  function familyCardAfterToast(id: string) {
    lastSaved.current = id;
    setFamilyCard(null);
    const show = () => {
      if (!familyDue.current || lastSaved.current !== id) return;
      backend.familyCard?.markShown(spaceId);
      setFamilyCard(familyDue.current);
    };
    return { onAutoClose: show, onDismiss: show };
  }

  function save(e?: React.FormEvent) {
    e?.preventDefault();
    if (saving) return;

    const problem = validateDraft({ amountText, categoryId, lines });
    if (problem) {
      setShowErrors(true);
      // Said on the tiles themselves, not in a toast at the other end of the screen.
      if (problem === "categoryRequired") {
        setCategoryMissing((n) => n + 1);
        return;
      }
      toast.error(t.err[problem]);
      if (problem === "amountFormat" || problem === "amountZero" || problem === "amountMissing") {
        amountRef.current?.focus();
      }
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
      note: noteOpen || askOther !== "no" ? note : null,
      items: lines.map((l) => ({
        itemId: l.itemId,
        qty: l.qty,
        unit: l.unit,
        pricePaise: linePrice(l).paise,
      })),
    };

    // New bills survive a dead network: they go to the offline queue and sync later.
    // Edits need the network (the screen came from the server anyway).
    const { offline } = backend;
    async function saveOffline(queue: NonNullable<typeof offline>["queue"]) {
      await queue(input, spaceId);
      toast.success(
        totalPaise === null
          ? t.add.savedOfflineNoPrice
          : t.add.savedOffline(formatINR(totalPaise)),
        {
          action: { label: t.common.undo, onClick: () => undoOffline(id) },
          duration: UNDO_TOAST_MS,
          ...familyCardAfterToast(id),
        },
      );
      celebrate();
      reset();
    }

    setSaving(true);
    void (async () => {
      try {
        if (offline && !isEdit && !navigator.onLine) {
          await saveOffline(offline.queue);
          return;
        }
        const res = await withTimeout(backend.saveBill(input, spaceId), SAVE_TIMEOUT_MS);
        if (!res.ok) {
          toast.error(res.error);
          return;
        }
        if (isEdit) {
          toast.success(t.add.updated);
          router.push(doneHref);
          return;
        }
        const countsToday = date.kind === "today" && totalPaise !== null;
        const newToday = countsToday ? todayTotal + totalPaise : todayTotal;
        if (countsToday) setTodayTotal(newToday);
        setShowHint(false);
        if (
          family &&
          backend.familyCard &&
          shouldShowFamilyCard({
            ...family,
            firstSave: showHint,
            alreadyShown: backend.familyCard.shown(spaceId),
          })
        ) {
          familyDue.current = family;
        }
        toast.success(
          totalPaise === null ? t.add.addedNoPrice : t.add.added(formatINR(totalPaise)),
          {
            description: newToday > 0 ? t.add.todayTotal(formatINR(newToday)) : undefined,
            action: {
              label: t.common.undo,
              onClick: () => {
                if (countsToday) setTodayTotal((v) => v - totalPaise);
                undo(res.data.id);
              },
            },
            duration: UNDO_TOAST_MS,
            ...familyCardAfterToast(id),
          },
        );
        celebrate();
        reset();
      } catch (err) {
        if (offline && !isEdit && isNetworkError(err, navigator.onLine)) {
          try {
            await saveOffline(offline.queue);
            return;
          } catch {
            // Couldn't even store it on the phone: fall through, the draft stays on screen.
          }
        }
        // The draft (and its id) is kept, so tapping Save again is safe.
        backend.logError("add.save", err instanceof Error ? err.message : String(err));
        toast.error(
          isEdit
            ? t.add.editNeedsNet
            : t.add.saveFailed,
        );
      } finally {
        setSaving(false);
      }
    })();
  }

  return (
    <>
      <form onSubmit={save} className="flex flex-1 flex-col gap-7 pt-2" noValidate>
        <div className="rz-enter flex flex-col gap-1.5 px-5">
          <label htmlFor="amount" className="text-[15px] text-ink-2">
            {t.add.amountLabel}
          </label>
          <AmountField
            ref={amountRef}
            id="amount"
            name="amount"
            inputMode="numeric"
            autoComplete="off"
            autoFocus={!isEdit || focusAmount}
            enterKeyHint="done"
            value={amountText}
            onChange={(e) => setAmountText(e.target.value)}
            invalid={showErrors && !!amount.error}
            aria-describedby={amount.error ? "amount_error" : undefined}
          />
          {showHint && amountText.trim() === "" && (
            <p className="text-[13px] text-ink-3">{t.add.firstRunHint}</p>
          )}
          {amount.error && amountText.trim() !== "" && (
            <p id="amount_error" className="text-[13px] text-danger">
              {t.err[amount.error]}
            </p>
          )}
        </div>

        <div className="rz-enter rz-enter-1">
          <CategoryChips
            ref={categoryRef}
            categories={categories}
            value={categoryId}
            onChange={pickCategory}
            invalid={categoryMissing > 0}
          />
          {askOther !== "no" && (
            <OtherCategoryField value={note} onChange={setNote} autoFocus={askOther === "tapped"} />
          )}
        </div>

        <div className="rz-enter rz-enter-2 -my-1.5">
          <BillMetaRow
            date={date}
            onDateChange={setDate}
            paymentMode={paymentMode}
            onPaymentModeChange={setPaymentMode}
            note={note}
            onNoteChange={setNote}
            noteOpen={noteOpen}
            onNoteOpen={() => setNoteOpen(true)}
            noteAbove={askOther !== "no"}
          />
        </div>

        <div className="rz-enter rz-enter-3">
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
        </div>

        {/* Stays above the floating tab bar so Save is always one tap away. */}
        <div className="rz-save-bar sticky bottom-[var(--tabbar-clear)] mt-auto bg-gradient-to-t from-background from-70% to-transparent px-5 pt-4 pb-3">
          <button
            type="submit"
            disabled={saving}
            className={cn(
              "flex h-14 w-full items-center justify-center gap-2 rounded-full text-[17px] font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
              "transition-[scale,background-color,color] duration-[var(--dur-state)]",
              saving ? "bg-sunk text-ink-3" : "bg-ink text-paper",
            )}
          >
            {saving ? (
              t.common.saving
            ) : justSaved ? (
              <span key={justSaved} className="flex items-center gap-2" aria-live="polite">
                <span className="rz-coin-pop size-2.5 rounded-full bg-gold" aria-hidden />
                <Check className="size-5" aria-hidden />
                {t.add.savedTick}
              </span>
            ) : isEdit ? (
              t.common.update
            ) : (
              t.common.save
            )}
          </button>
        </div>
      </form>
      {/* After the form, so it never moves or covers the next entry. */}
      {familyCard && (
        <FamilyCard
          spaceName={familyCard.spaceName}
          inviteCode={familyCard.inviteCode}
          onClose={() => {
            familyDue.current = null;
            setFamilyCard(null);
          }}
        />
      )}
    </>
  );
}
