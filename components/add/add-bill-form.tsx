"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Check, ChevronDown } from "lucide-react";
import { FieldError } from "@/components/field-error";
import { HeaderToday } from "@/components/app-shell/header-today";
import { useBackend } from "@/components/backend/backend-provider";
import { useT } from "@/components/i18n/i18n-provider";
import type { AddItem, AddScreenData, TodayEntry } from "@/lib/add-data";
import {
  dateChoiceFor,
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
import type { ParsedItem } from "@/lib/parse/types";
import { computeSplit, emptySplit, leavePart, splitProblem, togglePick, typePart } from "@/lib/split";
import type { SaveBillInput } from "@/lib/validation/bills";
import { AmountField } from "./amount-field";
import { BillMetaRow } from "./bill-meta-row";
import { CategoryChips } from "./category-chips";
import { FamilyCard } from "./family-card";
import { ItemsSection } from "./items-section";
import { OtherCategoryField } from "./other-category-field";
import { QuickEntry } from "./quick-entry";
import { SaveBar } from "./save-bar";
import { SplitAmounts, splitInputId } from "./split-amounts";
import { SplitAsk } from "./split-ask";
import { TodayEntries } from "./today-entries";
import { useSaveBills } from "./use-save-bills";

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
  /** The last few bills written today, shown while nothing else is going on. */
  todayEntries?: TodayEntry[];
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
  todayEntries = [],
  firstRun = false,
  focusAmount = false,
  family,
}: Props) {
  const isEdit = initial !== undefined;
  const router = useRouter();
  const t = useT();
  const backend = useBackend();
  // Draft ids, one per bill this save will make (one, unless it's split). Kept until
  // a save succeeds, so a retry updates the same bills instead of duplicating them.
  const [billIds, setBillIds] = useState(() => [initial?.id ?? newId()]);
  const [amountText, setAmountText] = useState(initial?.amountText ?? "");
  // Picked categories. Two or more = split mode: one bill each, with its own amount.
  const [picked, setPicked] = useState(() =>
    initial?.categoryId ? { ...emptySplit, ids: [initial.categoryId] } : emptySplit,
  );
  const categoryId = picked.ids[0] ?? null;
  const isSplit = picked.ids.length > 1;
  // A 2nd category tapped while the bill has items: waiting for "remove items to split?".
  const [splitAsk, setSplitAsk] = useState<string | null>(null);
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
  const { saveBills, saving, justSaved } = useSaveBills(spaceId, todayPaise);
  // "Ya khud bharo": the form is the second way in, so it starts closed. Closing keeps its draft.
  const [manualOpen, setManualOpen] = useState(isEdit);
  // "Likh ke daalo" cards are on screen: the form steps aside too.
  const [resultOpen, setResultOpen] = useState(false);
  const formShown = manualOpen && !resultOpen;
  const toggleRef = useRef<HTMLButtonElement>(null);
  const amountRef = useRef<HTMLInputElement>(null);
  const [showHint, setShowHint] = useState(firstRun && !isEdit);
  // Kept in state: after the first save the server stops sending `family`.
  const [familyCard, setFamilyCard] = useState<Props["family"] | null>(null);
  const familyDue = useRef<Props["family"] | null>(null);
  const lastSaved = useRef("");
  // Goes up on every change to what the bill says. A save that finishes clears
  // the form only if nothing was typed while it was on its way (a quick second
  // entry must never be wiped).
  const draftVersion = useRef(0);
  useEffect(() => {
    draftVersion.current += 1;
  }, [amountText, picked, date, paymentMode, note, noteOpen, askOther, lines]);

  useEffect(() => {
    const tiles = categoryRef.current;
    if (!categoryMissing || !tiles) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    tiles.scrollIntoView({ block: "nearest", behavior: still ? "auto" : "smooth" });
    tiles.focus({ preventScroll: true });
  }, [categoryMissing]);

  function toggleManual() {
    if (manualOpen) return setManualOpen(false);
    // Drawn at once: iPhones open the keyboard only for a focus() inside the tap itself.
    flushSync(() => setManualOpen(true));
    amountRef.current?.focus({ preventScroll: true });
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    toggleRef.current?.scrollIntoView({ block: "start", behavior: still ? "auto" : "smooth" });
  }

  function tapCategory(id: string) {
    setSplitAsk(null);
    // An existing bill keeps exactly one category.
    if (isEdit) return setCategories({ ...emptySplit, ids: [id] });
    const adding = !picked.ids.includes(id);
    if (adding && picked.ids.length > 0 && lines.length > 0) return setSplitAsk(id);
    setCategories(togglePick(picked, id));
  }

  function removeItemsAndSplit(id: string) {
    setLines([]);
    setItemsOpen(false);
    setSplitAsk(null);
    setCategories(togglePick(picked, id));
  }

  function setCategories(next: typeof picked) {
    setPicked(next);
    // A fresh split isn't wrong yet.
    if (next.ids.length > 1) setShowErrors(false);
    if (data.categories.some((c) => c.isOther && next.ids.includes(c.id))) {
      if (askOther === "no") setAskOther("tapped");
    } else if (askOther !== "no") {
      setAskOther("no");
      // What was typed isn't lost: it stays as an ordinary note.
      setNoteOpen(note.trim() !== "");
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
  const split = computeSplit(amount.paise, picked);
  const splitBlocked = isSplit && splitProblem(split) !== null;
  const reconciliation = reconcile(
    amount.paise,
    lines.map((l) => linePrice(l).paise),
  );

  function priceTextFor(itemId: string, unit: DraftLine["unit"], qty: number): string {
    const p = prefillPrice(data.lastUnitPrices[lastPriceKey(itemId, unit)], qty);
    return p === null ? "" : paiseToInputValue(p);
  }

  function tapItem(item: AddItem) {
    setSplitAsk(null);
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
      const ids = [item.categoryId];
      // Re-checked: a just-created item can arrive after a category was tapped.
      setPicked((p) => (p.ids.length > 0 ? p : { ...emptySplit, ids }));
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
    setBillIds([newId()]);
    setAmountText("");
    setPicked(emptySplit);
    setSplitAsk(null);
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

  /** A first save just reached the server: the family card may be due. */
  function afterSync() {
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

    const wrong = isSplit ? splitProblem(split) : null;
    if (wrong) {
      setShowErrors(true);
      document.getElementById(splitInputId(wrong.id))?.focus();
      return;
    }

    const spentOn =
      date.kind === "today" ? todayIST() : date.kind === "yesterday" ? yesterdayIST() : date.value;
    const totalPaise = amount.paise;
    const ids = picked.ids.map((_, i) => billIds[i] ?? newId());
    setBillIds(ids);

    // Not a transition: a transition would keep "saving" on until the post-save
    // data refresh finishes, blocking a quick second entry.
    const inputs: SaveBillInput[] = split.parts.map((part, i) => ({
      id: ids[i],
      spentOn,
      totalPaise: isSplit ? part.paise : totalPaise,
      categoryId: part.id,
      paymentMode,
      note: noteOpen || askOther !== "no" ? note : null,
      items: isSplit
        ? []
        : lines.map((l) => ({
            itemId: l.itemId,
            qty: l.qty,
            unit: l.unit,
            pricePaise: linePrice(l).paise,
          })),
    }));

    const sum = totalPaise === null ? null : formatINR(totalPaise);
    const n = ids.length;
    const versionAtSave = draftVersion.current;
    void saveBills(inputs, {
      isEdit,
      text: {
        saved: isEdit
          ? t.add.updated
          : sum === null
            ? t.add.addedNoPrice
            : isSplit
              ? t.add.addedSplit(sum, n)
              : t.add.added(sum),
        savedOffline:
          sum === null
            ? t.add.savedOfflineNoPrice
            : isSplit
              ? t.add.savedOfflineSplit(sum, n)
              : t.add.savedOffline(sum),
        failed: isEdit ? t.add.editNeedsNet : t.add.saveFailed,
      },
      onSynced: afterSync,
      toastOptions: () => familyCardAfterToast(ids[0]),
    }).then((res) => {
      if (!res.ok) setBillIds((all) => all.map((id) => (res.removedIds.includes(id) ? newId() : id)));
      else if (isEdit) router.push(doneHref);
      else if (draftVersion.current === versionAtSave) reset();
      // Typed during "Saving…": keep it, as a new bill (fresh ids, so it can't overwrite the one just saved).
      else setBillIds((all) => all.map(() => newId()));
    });
  }

  /** "Likh ke daalo" understood only part of it: put that part in the form, unless it's in use. */
  function prefill(item: ParsedItem, itemCategoryId: string | null): boolean {
    if (item.amount_paise === null || amountText.trim() !== "" || lines.length > 0 || picked.ids.length > 0) return false;
    setAmountText(paiseToInputValue(item.amount_paise));
    setDate(dateChoiceFor(item.date, todayIST(), yesterdayIST()));
    if (item.payment) setPaymentMode(item.payment);
    if (item.item) {
      const other = data.categories.some((c) => c.isOther && c.id === itemCategoryId);
      setNote(item.item);
      setNoteOpen(!other);
      if (itemCategoryId) setPicked({ ...emptySplit, ids: [itemCategoryId] });
      if (other) setAskOther("saved");
    }
    setManualOpen(true);
    return true;
  }

  return (
    <div className="rz-add flex flex-1 flex-col">
      {!isEdit && (
        <>
          <HeaderToday paise={todayPaise} spaceId={spaceId} />
          <QuickEntry
            categories={categories}
            items={items}
            saveBills={saveBills}
            saving={saving}
            onResult={setResultOpen}
            examples={!manualOpen}
            onPrefill={prefill}
            onSynced={afterSync}
            toastOptions={familyCardAfterToast}
          />
          {!resultOpen && (
            <button
              ref={toggleRef}
              type="button"
              onClick={toggleManual}
              aria-expanded={manualOpen}
              aria-controls="manual_form"
              className="mx-4 mt-2 flex h-12 shrink-0 items-center gap-1.5 self-start rounded-full px-1 text-base font-medium text-ink-2 outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {t.add.manualToggle}
              <ChevronDown
                className={cn("size-[18px] transition-transform duration-[var(--dur-state)]", manualOpen && "rotate-180")}
                aria-hidden
              />
            </button>
          )}
          {!resultOpen && !manualOpen && <TodayEntries entries={todayEntries} />}
        </>
      )}
      <form
        id="manual_form"
        onSubmit={save}
        className={cn("flex flex-col gap-5", isEdit && "pt-2", !formShown && "hidden")}
        noValidate
      >
        <div className="rz-enter flex flex-col px-5">
          <label htmlFor="amount" className="text-base text-ink-2">
            {t.add.amountLabel}
          </label>
          <AmountField
            ref={amountRef}
            id="amount"
            name="amount"
            inputMode="numeric"
            autoComplete="off"
            autoFocus={focusAmount}
            enterKeyHint="done"
            value={amountText}
            onChange={(e) => setAmountText(e.target.value)}
            invalid={showErrors && !!amount.error}
            aria-describedby={amount.error ? "amount_error" : undefined}
          />
          {showHint && amountText.trim() === "" && (
            <p className="text-sm text-ink-2">{t.add.firstRunHint}</p>
          )}
          {amount.error && amountText.trim() !== "" && (
            <FieldError id="amount_error">{t.err[amount.error]}</FieldError>
          )}
        </div>

        <div className="rz-enter rz-enter-1">
          <CategoryChips
            ref={categoryRef}
            categories={categories}
            value={picked.ids}
            multiple={!isEdit}
            onChange={tapCategory}
            missed={categoryMissing}
          />
          {splitAsk && lines.length > 0 && (
            <SplitAsk
              onRemove={() => removeItemsAndSplit(splitAsk)}
              onKeep={() => setSplitAsk(null)}
            />
          )}
          {isSplit && (
            <SplitAmounts
              categories={categories}
              split={split}
              texts={picked.texts}
              onType={(id, text) => setPicked((p) => typePart(p, id, text))}
              onLeave={(id) => setPicked((p) => leavePart(p, id))}
              tried={showErrors}
            />
          )}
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

        {/* Items belong to one bill, so a split has none. */}
        {!isSplit && (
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
        )}

        {/* Not drawn while the form is closed: the page and the toasts look for it to
            know how much room to leave. */}
        {formShown && (
          <SaveBar>
            <button
              type="submit"
              disabled={saving}
              // Still tappable: the tap says which box to fix.
              aria-disabled={splitBlocked || undefined}
              className={cn(
                "flex h-14 w-full items-center justify-center gap-2 rounded-full text-[17px] font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
                "transition-[scale,background-color,color] duration-[var(--dur-state)]",
                saving || splitBlocked ? "bg-sunk text-ink-2" : "bg-primary text-primary-foreground",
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
          </SaveBar>
        )}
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
    </div>
  );
}
