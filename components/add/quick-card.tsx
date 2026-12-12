"use client";

import { useState } from "react";
import { ChevronDown, Ungroup, X } from "lucide-react";
import { CategoryIcon } from "@/components/category-icon";
import { FieldError } from "@/components/field-error";
import { useT } from "@/components/i18n/i18n-provider";
import type { AddCategory } from "@/lib/add-data";
import { dateChoiceFor, parseAmount, PAYMENT_MODES } from "@/lib/bill-draft";
import { dayLabel, todayIST, yesterdayIST } from "@/lib/dates";
import { formatINR, groupAmountInput, paiseToInputValue } from "@/lib/money";
import {
  cardAmount,
  cardProblem,
  cardTitle,
  isGrouped,
  pricedByLines,
  removeLine,
  unpricedLines,
  type Card,
  type CardLine,
} from "@/lib/parse/cards";
import { cn } from "@/lib/utils";
import { DateChips } from "./bill-meta-row";
import { Chip } from "./chip";
import { SwipeRow } from "./swipe-row";

/** The amount box's element id, so "Save sab" can go to the one still missing. */
export const cardAmountId = (cardId: string) => `quick_amount_${cardId}`;
const lineAmountId = (cardId: string, lineId: string) => `quick_amount_${cardId}_${lineId}`;

/** The box to fill in for the card's problem: its amount, or the item price that is missing or wrong. */
export function problemInputId(card: Card): string {
  if (!pricedByLines(card)) return cardAmountId(card.id);
  const bad = card.lines.find((l) => l.priceText.trim() !== "" && parseAmount(l.priceText).paise === null);
  const line = bad ?? unpricedLines(card)[0];
  return line ? lineAmountId(card.id, line.id) : cardAmountId(card.id);
}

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
  /** A whole card is fine too: the parent merges it. */
  onChange: (patch: Partial<Card>) => void;
  onRemove: () => void;
  /** "Alag karo": one card per item. */
  onSplit: () => void;
  /** Enter in the amount: on to the next card that has none. */
  onAmountDone: () => void;
};

/** One bill understood from the text. Looks like a row to read; every part of it can be tapped and changed. */
export function QuickCard({ card, index, categories, askAmount, onChange, onRemove, onSplit, onAmountDone }: Props) {
  const t = useT();
  const [open, setOpen] = useState<"category" | "date" | "payment" | null>(null);
  const toggle = (what: typeof open) => setOpen((o) => (o === what ? null : what));
  const grouped = isGrouped(card);
  const byLines = pricedByLines(card);
  const problem = cardProblem(card);
  // A price missing or wrong inside: the items stay open until it's sorted.
  const lineProblem = byLines && problem !== null;
  const [showItems, setShowItems] = useState(false);
  const itemsOpen = grouped && (showItems || lineProblem);
  const today = todayIST();
  const category = categories.find((c) => c.id === card.categoryId);
  const { paise, error } = cardAmount(card);
  // No price yet: the card asks for it. That's a question, not an error.
  const empty = !byLines && card.amountText.trim() === "";
  const showError = !byLines && error !== null && !empty;
  const unsure = problem?.kind === "unsure";
  const amountId = cardAmountId(card.id);
  const title = cardTitle(card);

  const setLine = (id: string, patch: Partial<CardLine>) =>
    onChange({ lines: card.lines.map((l) => (l.id === id ? { ...l, ...patch } : l)), sumAccepted: false });

  return (
    <li className="rz-card" style={{ "--i": index } as React.CSSProperties}>
      <SwipeRow
        onRemove={onRemove}
        className={cn(
          "bg-surface",
          (empty || unsure) && "ring-2 ring-gold ring-inset",
          (showError || problem?.kind === "fix") && "ring-2 ring-danger ring-inset",
        )}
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
              {grouped ? (
                <button
                  type="button"
                  onClick={() => setShowItems(!itemsOpen)}
                  aria-expanded={itemsOpen}
                  aria-label={`${title}. ${t.add.quickShowItems(card.lines.length)}`}
                  className={`flex min-h-12 min-w-0 flex-1 items-start gap-1 rounded-[12px] pt-4 text-left text-base leading-6 font-medium ${focusRing}`}
                >
                  <span className="line-clamp-2">{title}</span>
                  <ChevronDown
                    aria-hidden
                    className={cn("mt-1 size-4 shrink-0 text-ink-2 transition-transform", itemsOpen && "rotate-180")}
                  />
                </button>
              ) : (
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
              )}
              {byLines ? (
                // The sum of the items: changed through them.
                <button
                  type="button"
                  onClick={() => setShowItems(!itemsOpen)}
                  aria-expanded={itemsOpen}
                  aria-label={`${t.add.quickAmount} ${formatINR(paise ?? 0)}`}
                  className={`flex h-12 min-w-24 shrink-0 items-baseline justify-end rounded-[12px] pt-[15px] pr-4 pl-2 text-[20px] leading-7 font-semibold tabular-nums ${focusRing}`}
                >
                  <span aria-hidden className="mr-0.5 text-base font-medium text-ink-2">
                    ₹
                  </span>
                  {groupAmountInput(paiseToInputValue(paise ?? 0))}
                </button>
              ) : (
                <AmountBox
                  id={amountId}
                  value={card.amountText}
                  onChange={(amountText) => onChange({ amountText })}
                  label={t.add.quickAmount}
                  placeholder={t.add.quickHowMuch}
                  autoFocus={askAmount}
                  invalid={showError}
                  onDone={onAmountDone}
                />
              )}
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
                aria-label={t.add.quickRemove(title)}
                className={`ml-auto flex size-12 shrink-0 items-center justify-center rounded-full text-ink-2 ${focusRing}`}
              >
                <X className="size-[18px]" aria-hidden />
              </button>
            </div>
          </div>
        </div>

        {showError && error && (
          <FieldError id={`${amountId}_error`} className="justify-end px-4 pb-3">
            {t.err[error]}
          </FieldError>
        )}

        {itemsOpen && (
          <div className="border-t border-line">
            <ul aria-label={t.add.quickShowItems(card.lines.length)}>
              {card.lines.map((line) => {
                const price = parseAmount(line.priceText);
                const wrong = price.error !== null;
                const missing = byLines && line.priceText.trim() === "";
                return (
                  <li key={line.id} className="flex items-stretch pl-[60px]">
                    <input
                      aria-label={t.add.quickItem}
                      placeholder={t.add.quickItem}
                      autoComplete="off"
                      enterKeyHint="done"
                      maxLength={60}
                      value={line.name}
                      onChange={(e) => setLine(line.id, { name: e.target.value })}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") e.currentTarget.blur();
                      }}
                      className={`h-12 min-w-0 flex-1 truncate rounded-[12px] bg-transparent text-base placeholder:text-ink-2 ${focusRing}`}
                    />
                    {line.qty && <span className="flex shrink-0 items-center pl-1 text-sm text-ink-2">{line.qty}</span>}
                    <AmountBox
                      id={lineAmountId(card.id, line.id)}
                      value={line.priceText}
                      onChange={(priceText) => setLine(line.id, { priceText })}
                      label={t.add.quickLinePrice(line.name.trim())}
                      // Only a question while the other items have prices: else the card's amount is the bill.
                      placeholder={byLines ? t.add.quickNoPrice : "₹"}
                      invalid={wrong}
                      ask={missing && !card.sumAccepted}
                      small
                      onDone={onAmountDone}
                    />
                    <button
                      type="button"
                      onClick={() => onChange(removeLine(card, line.id))}
                      aria-label={t.add.quickRemove(line.name)}
                      className={`flex size-12 shrink-0 items-center justify-center rounded-full text-ink-2 ${focusRing}`}
                    >
                      <X className="size-4" aria-hidden />
                    </button>
                  </li>
                );
              })}
            </ul>
            <div className="flex flex-wrap items-center justify-between gap-x-2 px-3 pb-1.5 pl-[60px]">
              <button
                type="button"
                onClick={onSplit}
                className={`flex h-12 items-center gap-1.5 rounded-full px-1 text-sm font-medium text-ink-2 ${focusRing}`}
              >
                <Ungroup className="size-4" aria-hidden />
                {t.add.quickSplit}
              </button>
              {unsure && (
                <button
                  type="button"
                  onClick={() => onChange({ sumAccepted: true })}
                  className="group flex h-12 items-center outline-none"
                >
                  <span className="flex h-9 items-center rounded-full px-3.5 text-sm font-semibold text-ink ring-2 ring-gold ring-inset tabular-nums group-focus-visible:ring-ring">
                    {t.add.quickAcceptSum(formatINR(paise ?? 0))}
                  </span>
                </button>
              )}
            </div>
            {problem?.kind === "fix" && (
              <FieldError className="justify-end px-4 pb-3">{t.add.quickFixAmount(problem.name)}</FieldError>
            )}
          </div>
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

/**
 * An amount that reads like text: "₹" in front once there is one, and a box exactly as wide as
 * what's in it. `small` is an item's price inside a grouped card.
 */
function AmountBox(props: {
  id: string;
  value: string;
  onChange: (text: string) => void;
  label: string;
  placeholder: string;
  autoFocus?: boolean;
  invalid: boolean;
  /** Missing, and the card waits for it: gold underline. */
  ask?: boolean;
  small?: boolean;
  onDone: () => void;
}) {
  const [typing, setTyping] = useState(false);
  const empty = props.value.trim() === "";
  // Commas only while reading: they would move the cursor while typing.
  const shown = typing ? props.value : groupAmountInput(props.value);
  const size = props.small ? "text-base font-medium" : "text-[20px] font-semibold";
  return (
    <label
      htmlFor={props.id}
      className={cn(
        "flex h-12 shrink-0 items-baseline justify-end pr-4 pl-2 leading-7 tabular-nums",
        props.small ? "min-w-16 pt-[11px] pr-1" : "min-w-24 pt-[15px]",
        size,
      )}
    >
      {!empty && (
        <span aria-hidden className={cn("mr-0.5 font-medium text-ink-2", props.small ? "text-sm" : "text-base")}>
          ₹
        </span>
      )}
      {/* The hidden copy gives the box exactly the width of its text. */}
      <span className={cn("relative", props.ask && "border-b-2 border-gold")}>
        <span aria-hidden className={cn("invisible block h-7 whitespace-pre", empty && !props.small && "text-[17px] font-medium")}>
          {empty ? props.placeholder : shown}
        </span>
        <input
          id={props.id}
          maxLength={14}
          aria-label={props.label}
          inputMode="numeric"
          autoComplete="off"
          enterKeyHint="done"
          autoFocus={props.autoFocus}
          placeholder={props.placeholder}
          value={shown}
          onFocus={() => setTyping(true)}
          onBlur={() => setTyping(false)}
          onChange={(e) => props.onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== "Enter") return;
            e.currentTarget.blur();
            props.onDone();
          }}
          aria-invalid={props.invalid || undefined}
          aria-describedby={props.invalid && !props.small ? `${props.id}_error` : undefined}
          // The text stays 28px, but the box to tap is 44px tall, centred on it, and at
          // least 44px wide (growing to the left), so a short "70" is easy to hit.
          className={cn(
            "absolute -top-2 right-0 h-11 w-full min-w-11 bg-transparent text-right outline-none placeholder:font-medium placeholder:text-ink-2",
            !props.small && "placeholder:text-[17px]",
            props.invalid && "text-danger",
          )}
        />
      </span>
    </label>
  );
}

const Dot = () => (
  <span aria-hidden className="flex-1 px-1.5 text-center">
    ·
  </span>
);
