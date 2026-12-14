"use client";

import { useEffect, useRef, useState } from "react";
import { PencilLine, TriangleAlert } from "lucide-react";
import { useBackend } from "@/components/backend/backend-provider";
import { CountTo } from "@/components/count-to";
import { useT } from "@/components/i18n/i18n-provider";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { notify } from "@/lib/notify";
import type { AddCategory, AddItem } from "@/lib/add-data";
import { todayIST } from "@/lib/dates";
import { formatINR } from "@/lib/money";
import {
  cardProblem,
  cardsToBills,
  cardsTotal,
  cardTitle,
  categoryFor,
  splitCard,
  toCards,
  unknownNames,
  type Card,
} from "@/lib/parse/cards";
import { groupItems } from "@/lib/parse/group";
import { rulesOnly } from "@/lib/parse/pipeline";
import { parseWithRules } from "@/lib/parse/rules";
import type { ParsedItem, ParseResult } from "@/lib/parse/types";
import { cn } from "@/lib/utils";
import { Composer } from "./composer";
import { problemInputId, QuickCard } from "./quick-card";
import { SaveBar } from "./save-bar";
import type { useSaveBills } from "./use-save-bills";

const newId = () => crypto.randomUUID();
/** How long the tick stays over the empty box after a save. */
const DONE_MS = 1200;

type Props = {
  categories: AddCategory[];
  /** The space's items: a grouped card's things are saved as these. */
  items: AddItem[];
  saveBills: ReturnType<typeof useSaveBills>["saveBills"];
  saving: boolean;
  /** The result is showing: the form below steps aside. */
  onResult: (showing: boolean) => void;
  /** Puts one half-understood expense into the form. False if the form is already in use. */
  onPrefill: (item: ParsedItem, categoryId: string | null) => boolean;
  /** Off while the form below is open: it needs the room. */
  examples: boolean;
  onSynced: () => void;
  toastOptions: (firstId: string) => { onAutoClose: () => void; onDismiss: () => void };
};

/**
 * "Likh ke daalo": type expenses like a WhatsApp message, check the cards, save.
 * Nothing is saved before "Save sab". The rules read it on the phone; only what
 * they can't read is sent to the server.
 */
export function QuickEntry({
  categories,
  items: knownItems,
  saveBills,
  saving,
  onResult,
  onPrefill,
  examples,
  onSynced,
  toastOptions,
}: Props) {
  const t = useT();
  const backend = useBackend();
  const [text, setText] = useState("");
  /** The text the cards came from. */
  const [readText, setReadText] = useState("");
  const [reading, setReading] = useState(false);
  const [failed, setFailed] = useState(false);
  // Expenses left out of the result: always said, never silent.
  const [missed, setMissed] = useState(0);
  const [cards, setCards] = useState<Card[]>([]);
  // The summary was tapped: the composer is back, and the cards wait behind it.
  const [editing, setEditing] = useState(false);
  /** The first card without a price, when the cards appeared. */
  const [askId, setAskId] = useState<string | null>(null);
  // Cards that come back with Undo don't wait for a turn in the stagger.
  const [stagger, setStagger] = useState(true);
  const [done, setDone] = useState(false);
  /** "Deleted · Undo" toasts still on screen; useless once these cards are gone. */
  const undoToasts = useRef<string[]>([]);
  // The card × or a swipe wants gone; kept while the dialog closes, so its text doesn't vanish early.
  const [removing, setRemoving] = useState<Card | null>(null);
  const [asking, setAsking] = useState(false);
  /** Items made for grouped cards, kept so a retry doesn't make them again. */
  const madeItems = useRef<AddItem[]>([]);
  // Making those items, before the bills go to saveBills.
  const [preparing, setPreparing] = useState(false);
  const busy = saving || preparing;
  const result = cards.length > 0 && !editing;

  useEffect(() => {
    if (!done) return;
    const id = setTimeout(() => setDone(false), DONE_MS);
    return () => clearTimeout(id);
  }, [done]);

  function dropUndo() {
    for (const id of undoToasts.current) notify.dismiss(id);
    undoToasts.current = [];
  }

  function clearCards() {
    dropUndo();
    setCards([]);
    setEditing(false);
    setFailed(false);
    setMissed(0);
    onResult(false);
  }

  function type(next: string) {
    setText(next);
    setDone(false);
    // Emptying the box is how a result is thrown away.
    if (next === "" || cards.length === 0) clearCards();
  }

  async function understand(typed: string): Promise<ParseResult> {
    const today = todayIST();
    const rules = parseWithRules(typed, today);
    if (rules.complete) return { items: rules.items, failed: false, missed: 0 };
    const alone = rulesOnly(rules, today);
    if (!backend.parseExpenses || !navigator.onLine) return alone;
    try {
      const res = await backend.parseExpenses(typed);
      return Array.isArray(res.items) ? res : { ...alone, failed: true };
    } catch {
      return { ...alone, failed: true };
    }
  }

  async function read() {
    if (reading || busy) return;
    const typed = text.trim();
    // Nothing was changed: the same cards again, with the edits made on them.
    if (cards.length > 0 && typed === readText) {
      setEditing(false);
      onResult(true);
      return;
    }
    clearCards();
    setReading(true);
    try {
      const { items, failed: notAll, missed: left } = await understand(typed);
      setFailed(notAll);
      setReadText(typed);
      const only = notAll && items.length === 1 ? items[0] : null;
      if (only && onPrefill(only, categoryFor(only.category, categories)?.id ?? null)) return;
      // With nothing understood, "fill it in below" already says it.
      if (items.length === 0) return;
      // One trip to the sabziwala is one bill: same category, day and payment go together.
      const next = toCards(groupItems(items), categories, newId);
      setMissed(left);
      setAskId(next.find((c) => cardProblem(c)?.kind === "need")?.id ?? null);
      setStagger(true);
      setCards(next);
      onResult(true);
      window.scrollTo({ top: 0 });
    } finally {
      setReading(false);
    }
  }

  function edit() {
    setEditing(true);
    onResult(false);
  }

  function remove(card: Card) {
    const at = cards.findIndex((c) => c.id === card.id);
    if (at < 0) return;
    const left = cards.filter((c) => c.id !== card.id);
    setAsking(false);
    setCards(left);
    setStagger(false);
    setAskId(null);
    if (left.length === 0) {
      setFailed(false);
      onResult(false);
    }
    const id = `quick-${card.id}`;
    undoToasts.current.push(id);
    // Not saved yet, so no "Recently deleted" hint: Undo is the only way back.
    notify.deleted(
      t.toast.deleted,
      {
        label: t.common.undo,
        onUndo: () => {
          setCards((now) => (now.some((c) => c.id === card.id) ? now : [...now.slice(0, at), card, ...now.slice(at)]));
          setEditing(false);
          onResult(true);
        },
      },
      { id },
    );
  }

  function split(card: Card) {
    setStagger(false);
    setAskId(null);
    setCards((all) => all.flatMap((c) => (c.id === card.id ? splitCard(c, newId) : [c])));
  }

  /** Scrolls to the first card whose amount is missing or wrong, and puts the cursor in it. */
  function goToMissing(except?: string) {
    const card = cards.find((c) => c.id !== except && cardProblem(c) !== null);
    const amount = card && document.getElementById(problemInputId(card));
    if (!amount) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    amount.focus({ preventScroll: true });
    amount.closest("li")?.scrollIntoView({ block: "center", behavior: still ? "auto" : "smooth" });
  }

  const total = cardsTotal(cards);
  const blocked = cards.map((c) => ({ card: c, problem: cardProblem(c) })).find((x) => x.problem !== null);
  // Something is still missing or wrong: then there is nothing to save yet.
  const ready = !blocked;
  const reason = !blocked?.problem
    ? null
    : blocked.problem.kind === "need"
      ? t.add.quickNeedAmount(blocked.problem.name)
      : blocked.problem.kind === "fix"
        ? t.add.quickFixAmount(blocked.problem.name)
        : t.add.quickUnsure(blocked.problem.name, formatINR(cardsTotal([blocked.card]).paise));

  /** A grouped card's things are saved as the space's items; new names are made first. Offline they go in the note. */
  async function itemsForSave(): Promise<AddItem[]> {
    const known = [...knownItems, ...madeItems.current];
    const missing = unknownNames(cards, known);
    if (missing.length === 0 || !navigator.onLine) return known;
    setPreparing(true);
    try {
      for (const input of missing) {
        const res = await backend.createItem(input);
        if (res.ok) madeItems.current.push(res.data);
      }
    } catch {
      // No network after all: the bills still save, with the names in the note.
    } finally {
      setPreparing(false);
    }
    return [...knownItems, ...madeItems.current];
  }

  async function saveAll() {
    if (busy) return;
    if (!ready) {
      goToMissing();
      return;
    }
    const bills = cardsToBills(cards, await itemsForSave());
    if (!bills) return;
    dropUndo();
    const sum = formatINR(total.paise);
    const res = await saveBills(bills, {
      text: {
        saved: t.add.quickAdded(sum, bills.length),
        savedOffline: t.add.quickSavedOffline(sum, bills.length),
        failed: t.add.saveFailed,
      },
      onSynced,
      toastOptions: () => toastOptions(bills[0].id),
    });
    if (res.ok) {
      setText("");
      clearCards();
      setDone(true);
      window.scrollTo({ top: 0 });
    } else if (res.removedIds.length > 0) {
      setCards((all) => all.map((c) => (res.removedIds.includes(c.id) ? { ...c, id: newId() } : c)));
    }
  }

  if (!result) {
    return (
      <section className="px-5 pt-2">
        <Composer
          text={text}
          onText={type}
          onRead={() => void read()}
          reading={reading}
          failed={failed && cards.length === 0}
          done={done}
          examples={examples}
        />
      </section>
    );
  }

  return (
    <section className="flex flex-col px-5 pt-2">
      <button
        type="button"
        onClick={edit}
        disabled={busy}
        aria-label={t.add.quickEdit(text)}
        className="rz-enter flex h-12 shrink-0 items-center gap-3 rounded-[16px] bg-sunk px-4 text-left text-base text-ink-2 outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span className="min-w-0 flex-1 truncate">{text}</span>
        <PencilLine className="size-[18px] shrink-0" aria-hidden />
      </button>

      <h2 className="rz-enter font-display pt-6 pb-4 text-[32px] tabular-nums">
        <span className="inline-block border-b-3 border-gold pb-1">
          <CountTo paise={total.paise} from={0} format={(amount) => t.add.quickTotal(total.count, amount)} />
        </span>
      </h2>

      {(missed > 0 || failed) && (
        <p
          role="status"
          className="mb-3 flex items-start gap-2 rounded-[14px] bg-notice px-3.5 py-2.5 text-sm font-medium text-notice-ink"
        >
          <TriangleAlert className="h-[1lh] w-4 shrink-0" aria-hidden />
          {missed > 0 ? t.add.quickMissed(missed) : t.add.quickFailed}
        </p>
      )}

      <ul className="flex flex-col gap-2" aria-label={t.add.quickCardsAria}>
        {cards.map((card, i) => (
          <QuickCard
            key={card.id}
            card={card}
            index={stagger ? i : 0}
            categories={categories}
            askAmount={card.id === askId}
            onChange={(patch) => setCards((all) => all.map((c) => (c.id === card.id ? { ...c, ...patch } : c)))}
            onRemove={() => {
              setRemoving(card);
              setAsking(true);
            }}
            onSplit={() => split(card)}
            onAmountDone={() => goToMissing(card.id)}
          />
        ))}
      </ul>
      {removing && (
        <ConfirmDialog
          open={asking}
          title={t.common.deleteAsk}
          detail={[cardTitle(removing).trim() || t.add.quickItem, cardsTotal([removing]).paise > 0 && formatINR(cardsTotal([removing]).paise)]
            .filter(Boolean)
            .join(" · ")}
          confirmLabel={t.common.deleteYes}
          onConfirm={() => remove(removing)}
          onCancel={() => setAsking(false)}
        />
      )}

      <SaveBar reason={reason} onReason={() => goToMissing()}>
        <button
          type="button"
          onClick={() => void saveAll()}
          data-primary
          disabled={busy}
          // Still tappable: the tap goes to the amount that is missing.
          aria-disabled={!ready || undefined}
          className={cn(
            "h-14 w-full rounded-full text-[17px] font-semibold tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
            busy || !ready ? "bg-sunk text-ink-2" : "bg-primary text-primary-foreground",
          )}
        >
          {busy ? t.common.saving : t.add.quickSaveAll(formatINR(total.paise))}
        </button>
      </SaveBar>
    </section>
  );
}
