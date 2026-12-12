"use client";

import { useState } from "react";
import { X } from "lucide-react";
import { CategoryIcon } from "@/components/category-icon";
import { FieldError } from "@/components/field-error";
import { useT } from "@/components/i18n/i18n-provider";
import type { AddCategory } from "@/lib/add-data";
import { dateChoiceFor, PAYMENT_MODES } from "@/lib/bill-draft";
import { dayLabel, todayIST, yesterdayIST } from "@/lib/dates";
import { groupAmountInput } from "@/lib/money";
import { cardAmount, type Card } from "@/lib/parse/cards";
import { cn } from "@/lib/utils";
import { DateChips } from "./bill-meta-row";
import { Chip } from "./chip";
import { SwipeRow } from "./swipe-row";

/** The amount box's element id, so "Save sab" can go to the one still missing. */
export const cardAmountId = (cardId: string) => `quick_amount_${cardId}`;

const focusRing = "outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring";
const panel = "flex flex-wrap gap-x-1.5 border-t border-line px-3 py-1.5";
/** 48px to tap, but the text sits at the top, close under the name. */
const metaButton = `flex h-12 min-w-12 items-start rounded-[12px] pt-1 text-left text-sm leading-5 text-ink-2 ${focusRing}`;

type Props = {
  card: Card;
  /** Place in the list, for the stagger. */
  index: number;
  categories: AddCategory[];
  /** No price in the text: open with the cursor in its amount. */
  askAmount: boolean;
  onChange: (patch: Partial<Card>) => void;
  onRemove: () => void;
  /** Enter in the amount: on to the next card that has none. */
  onAmountDone: () => void;
};

/** One expense understood from the text. Looks like a row to read; every part of it can be tapped and changed. */
export function QuickCard({ card, index, categories, askAmount, onChange, onRemove, onAmountDone }: Props) {
  const t = useT();
  const [open, setOpen] = useState<"category" | "date" | "payment" | null>(null);
  const toggle = (what: typeof open) => setOpen((o) => (o === what ? null : what));
  const [typing, setTyping] = useState(false);
  const today = todayIST();
  const category = categories.find((c) => c.id === card.categoryId);
  const { error } = cardAmount(card);
  // No price yet: the card asks for it. That's a question, not an error.
  const empty = card.amountText.trim() === "";
  const showError = error !== null && !empty;
  const amountId = cardAmountId(card.id);
  // Commas only while reading: they would move the cursor while typing.
  const amountShown = typing ? card.amountText : groupAmountInput(card.amountText);

  return (
    <li className="rz-card" style={{ "--i": index } as React.CSSProperties}>
      <SwipeRow
        onRemove={onRemove}
        className={cn("bg-surface", empty && "ring-2 ring-gold ring-inset", showError && "ring-2 ring-danger ring-inset")}
      >
        <div className="flex">
          <button
            type="button"
            onClick={() => toggle("category")}
            aria-label={`${t.add.categoryLegend} ${category?.name ?? ""}`}
            aria-expanded={open === "category"}
            className={`flex w-[60px] shrink-0 items-center justify-center rounded-[18px] ${focusRing}`}
          >
            <CategoryIcon emoji={category?.emoji ?? "➕"} size={40} />
          </button>

          <div className="min-w-0 flex-1">
            <div className="flex items-stretch">
              <input
                aria-label={t.add.quickItem}
                placeholder={t.add.quickItem}
                autoComplete="off"
                enterKeyHint="done"
                maxLength={200}
                value={card.item}
                onChange={(e) => onChange({ item: e.target.value })}
                onKeyDown={(e) => {
                  if (e.key === "Enter") e.currentTarget.blur();
                }}
                className={`h-12 min-w-0 flex-1 truncate rounded-[12px] bg-transparent pt-4 text-base leading-6 font-medium placeholder:font-normal placeholder:text-ink-2 ${focusRing}`}
              />
              <label
                htmlFor={amountId}
                className="flex h-12 min-w-24 shrink-0 items-baseline justify-end pt-[15px] pr-4 pl-2 text-[20px] leading-7 font-semibold tabular-nums"
              >
                {!empty && (
                  <span aria-hidden className="mr-0.5 text-base font-medium text-ink-2">
                    ₹
                  </span>
                )}
                {/* The hidden copy gives the box exactly the width of its text. */}
                <span className="relative">
                  <span aria-hidden className={cn("invisible block h-7 whitespace-pre", empty && "text-[17px] font-medium")}>
                    {empty ? t.add.quickHowMuch : amountShown}
                  </span>
                  <input
                    id={amountId}
                    maxLength={14}
                    aria-label={t.add.quickAmount}
                    inputMode="numeric"
                    autoComplete="off"
                    enterKeyHint="done"
                    autoFocus={askAmount}
                    placeholder={t.add.quickHowMuch}
                    value={amountShown}
                    onFocus={() => setTyping(true)}
                    onBlur={() => setTyping(false)}
                    onChange={(e) => onChange({ amountText: e.target.value })}
                    onKeyDown={(e) => {
                      if (e.key !== "Enter") return;
                      e.currentTarget.blur();
                      onAmountDone();
                    }}
                    aria-invalid={showError || undefined}
                    aria-describedby={showError ? `${amountId}_error` : undefined}
                    // The text stays 28px, but the box to tap is 44px tall, centred on it, and at
                    // least 44px wide (growing to the left), so a short "70" is easy to hit.
                    className={cn(
                      "absolute -top-2 right-0 h-11 w-full min-w-11 bg-transparent text-right outline-none placeholder:text-[17px] placeholder:font-medium placeholder:text-ink-2",
                      showError && "text-danger",
                    )}
                  />
                </span>
              </label>
            </div>

            <div className="flex items-start">
              <button
                type="button"
                onClick={() => toggle("category")}
                aria-expanded={open === "category"}
                className={cn(metaButton, "min-w-0 shrink")}
              >
                <span className="truncate">{category?.name}</span>
              </button>
              <button
                type="button"
                onClick={() => toggle("date")}
                aria-expanded={open === "date"}
                className={cn(metaButton, "shrink-0 whitespace-nowrap")}
              >
                <Dot />
                {dayLabel(card.date, today, t.common, t.dates)}
              </button>
              <button
                type="button"
                onClick={() => toggle("payment")}
                aria-expanded={open === "payment"}
                className={cn(metaButton, "shrink-0 whitespace-nowrap")}
              >
                <Dot />
                {t.payment[card.payment]}
              </button>
              <button
                type="button"
                onClick={onRemove}
                aria-label={t.add.quickRemove(card.item)}
                className={`ml-auto flex size-12 shrink-0 items-center justify-center rounded-full text-ink-2 ${focusRing}`}
              >
                <X className="size-[18px]" aria-hidden />
              </button>
            </div>
          </div>
        </div>

        {showError && (
          <FieldError id={`${amountId}_error`} className="justify-end px-4 pb-3">
            {t.err[error]}
          </FieldError>
        )}

        {open === "category" && (
          <div role="group" aria-label={t.add.categoryLegend} className={panel}>
            {categories.map((c) => (
              <Chip
                key={c.id}
                selected={c.id === card.categoryId}
                onClick={() => {
                  onChange({ categoryId: c.id });
                  setOpen(null);
                }}
              >
                {c.name}
              </Chip>
            ))}
          </div>
        )}
        {open === "date" && (
          <div role="group" aria-label={t.add.whenAria} className={panel}>
            <DateChips
              date={dateChoiceFor(card.date, today, yesterdayIST())}
              onDateChange={(d) => {
                onChange({ date: d.kind === "today" ? today : d.kind === "yesterday" ? yesterdayIST() : d.value });
                setOpen(null);
              }}
            />
          </div>
        )}
        {open === "payment" && (
          <div role="group" aria-label={t.add.howAria} className={panel}>
            {PAYMENT_MODES.map((m) => (
              <Chip
                key={m}
                selected={m === card.payment}
                onClick={() => {
                  onChange({ payment: m });
                  setOpen(null);
                }}
              >
                {t.payment[m]}
              </Chip>
            ))}
          </div>
        )}
      </SwipeRow>
    </li>
  );
}

const Dot = () => (
  <span aria-hidden className="flex-1 px-1.5 text-center">
    ·
  </span>
);
