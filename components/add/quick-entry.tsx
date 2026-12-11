"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { useBackend } from "@/components/backend/backend-provider";
import { useT } from "@/components/i18n/i18n-provider";
import type { AddCategory } from "@/lib/add-data";
import { todayIST } from "@/lib/dates";
import { formatINR } from "@/lib/money";
import { cardsToBills, categoryFor, toCards, type Card } from "@/lib/parse/cards";
import { rulesOnly } from "@/lib/parse/pipeline";
import { parseWithRules } from "@/lib/parse/rules";
import { MAX_TEXT, type ParsedItem, type ParseResult } from "@/lib/parse/types";
import { cn } from "@/lib/utils";
import { QuickCard } from "./quick-card";
import type { useSaveBills } from "./use-save-bills";

const newId = () => crypto.randomUUID();

type Props = {
  categories: AddCategory[];
  saveBills: ReturnType<typeof useSaveBills>["saveBills"];
  saving: boolean;
  /** Cards are showing: the form below steps aside. */
  onCardsOpen: (open: boolean) => void;
  /** Puts one half-understood expense into the form. False if the form is already in use. */
  onPrefill: (item: ParsedItem, categoryId: string | null) => boolean;
  onSynced: () => void;
  toastOptions: (firstId: string) => { onAutoClose: () => void; onDismiss: () => void };
};

/**
 * "Likh ke daalo": type expenses like a WhatsApp message, check the cards, save.
 * Nothing is saved before "Save sab". The rules read it on the phone; only what
 * they can't read is sent to the server.
 */
export function QuickEntry({ categories, saveBills, saving, onCardsOpen, onPrefill, onSynced, toastOptions }: Props) {
  const t = useT();
  const backend = useBackend();
  const [text, setText] = useState("");
  const [reading, setReading] = useState(false);
  const [failed, setFailed] = useState(false);
  // Expenses left out of the result: always said, never silent.
  const [missed, setMissed] = useState(0);
  const [cards, setCardsState] = useState<Card[]>([]);
  const box = useRef<HTMLTextAreaElement>(null);

  // One line, growing with the text up to four (max-height does the stopping).
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [text]);

  function setCards(next: Card[]) {
    setCardsState(next);
    onCardsOpen(next.length > 0);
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
    if (reading || saving) return;
    const typed = text.trim();
    if (typed === "") {
      box.current?.focus();
      return;
    }
    setReading(true);
    setFailed(false);
    setMissed(0);
    try {
      const { items, failed: notAll, missed: left } = await understand(typed);
      setFailed(notAll);
      // With nothing understood, "fill it in below" already says it.
      setMissed(items.length > 0 ? left : 0);
      const only = notAll && items.length === 1 ? items[0] : null;
      if (only && onPrefill(only, categoryFor(only.category, categories)?.id ?? null)) setCards([]);
      else setCards(toCards(items, categories, newId));
    } finally {
      setReading(false);
    }
  }

  function close() {
    setCards([]);
    setFailed(false);
    setMissed(0);
  }

  // Null while any card has no (or a wrong) amount: then there is nothing to save yet.
  const bills = cardsToBills(cards);

  async function saveAll() {
    if (saving || !bills) return;
    const sum = formatINR(bills.reduce((n, b) => n + (b.totalPaise ?? 0), 0));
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
      close();
    } else if (res.removedIds.length > 0) {
      setCardsState((all) => all.map((c) => (res.removedIds.includes(c.id) ? { ...c, id: newId() } : c)));
    }
  }

  return (
    <section aria-labelledby="quick_label" className={cn("flex flex-col gap-2 px-5 pt-2 pb-4", cards.length > 0 && "flex-1")}>
      <label id="quick_label" htmlFor="quick_text" className="text-[15px] text-ink-2">
        {t.add.quickLabel}
      </label>
      <div className="flex items-end gap-2">
        <textarea
          ref={box}
          id="quick_text"
          rows={1}
          maxLength={MAX_TEXT}
          autoComplete="off"
          placeholder={t.add.quickPlaceholder}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setFailed(false);
            // Stays while the cards it's about are on screen.
            if (cards.length === 0) setMissed(0);
          }}
          aria-describedby={failed || missed > 0 ? "quick_message" : undefined}
          // 4 lines of 24px + padding.
          className="max-h-[120px] min-h-12 min-w-0 flex-1 resize-none rounded-[14px] bg-surface px-4 py-3 text-base leading-6 outline-none placeholder:text-ink-3 focus-visible:ring-2 focus-visible:ring-ring"
        />
        <button
          type="button"
          onClick={() => void read()}
          disabled={reading || saving}
          className={cn(
            "h-12 shrink-0 rounded-full px-5 text-[15px] font-semibold outline-none transition-colors duration-[var(--dur-state)] focus-visible:ring-2 focus-visible:ring-ring",
            reading || saving || text.trim() === "" ? "bg-sunk text-ink-2" : "bg-ink text-paper",
          )}
        >
          {reading ? t.add.quickReading : t.add.quickRead}
        </button>
      </div>
      <div role="status">
        {(failed || missed > 0) && (
          <p id="quick_message" className="text-[13px] font-medium text-danger">
            {missed > 0 ? t.add.quickMissed(missed) : t.add.quickFailed}
          </p>
        )}
      </div>

      {cards.length > 0 && (
        <>
          <ul className="flex flex-col gap-2" aria-label={t.add.quickCardsAria}>
            {cards.map((card) => (
              <QuickCard
                key={card.id}
                card={card}
                categories={categories}
                onChange={(patch) =>
                  setCardsState((all) => all.map((c) => (c.id === card.id ? { ...c, ...patch } : c)))
                }
                onRemove={() => {
                  const left = cards.filter((c) => c.id !== card.id);
                  if (left.length > 0) setCardsState(left);
                  else close();
                }}
              />
            ))}
          </ul>
          <div className="rz-save-bar sticky bottom-[var(--tabbar-clear)] z-10 -mx-5 mt-auto flex gap-2 bg-gradient-to-t from-background from-70% to-transparent px-5 pt-4 pb-3">
            <button
              type="button"
              onClick={close}
              disabled={saving}
              className="h-14 rounded-full bg-sunk px-5 text-[15px] font-medium text-ink outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {t.add.quickDiscard}
            </button>
            <button
              type="button"
              onClick={() => void saveAll()}
              disabled={saving || !bills}
              className={cn(
                "h-14 flex-1 rounded-full text-[17px] font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring",
                saving || !bills ? "bg-sunk text-ink-3" : "bg-ink text-paper",
              )}
            >
              {saving ? t.common.saving : t.add.quickSaveAll}
            </button>
          </div>
        </>
      )}
    </section>
  );
}
