"use client";

import { useState } from "react";
import { CalendarDays, X } from "lucide-react";
import { useT } from "@/components/i18n/i18n-provider";
import { Input } from "@/components/ui/input";
import type { AddCategory } from "@/lib/add-data";
import { dateChoiceFor, PAYMENT_MODES } from "@/lib/bill-draft";
import { dayLabel, todayIST, yesterdayIST } from "@/lib/dates";
import { cardAmount, type Card } from "@/lib/parse/cards";
import { cn } from "@/lib/utils";
import { DateChips } from "./bill-meta-row";
import { Chip } from "./chip";

// Keeps a field clear of the sticky Save bar when focus scrolls it into view.
const field =
  "h-12 scroll-mb-[calc(var(--tabbar-clear)+7rem)] rounded-[14px] border-transparent bg-sunk text-base";

type Props = {
  card: Card;
  categories: AddCategory[];
  onChange: (patch: Partial<Card>) => void;
  onRemove: () => void;
};

/** One expense understood from the text. Everything on it can be changed. */
export function QuickCard({ card, categories, onChange, onRemove }: Props) {
  const t = useT();
  const [open, setOpen] = useState<"category" | "date" | "payment" | null>(null);
  const toggle = (what: typeof open) => setOpen((o) => (o === what ? null : what));
  const today = todayIST();
  const category = categories.find((c) => c.id === card.categoryId);
  const { error } = cardAmount(card);
  // No price yet: the box asks for it. That's a question, not an error.
  const empty = card.amountText.trim() === "";
  const showError = error !== null && !empty;
  const amountId = `quick_amount_${card.id}`;

  return (
    <li className="rz-enter flex flex-col gap-1.5 rounded-[18px] bg-surface p-3">
      <div className="flex items-center gap-2">
        <Input
          aria-label={t.add.quickItem}
          placeholder={t.add.quickItem}
          autoComplete="off"
          maxLength={200}
          value={card.item}
          onChange={(e) => onChange({ item: e.target.value })}
          className={`${field} min-w-0 flex-1 px-3`}
        />
        <div className="relative w-24 shrink-0">
          {!empty && (
            <span
              aria-hidden
              className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-[15px] text-ink-3"
            >
              ₹
            </span>
          )}
          <Input
            id={amountId}
            aria-label={t.add.quickAmount}
            inputMode="numeric"
            autoComplete="off"
            enterKeyHint="done"
            placeholder={t.add.quickHowMuch}
            value={card.amountText}
            onChange={(e) => onChange({ amountText: e.target.value })}
            aria-invalid={showError || undefined}
            aria-describedby={showError ? `${amountId}_error` : undefined}
            className={cn(
              field,
              "pr-2 tabular-nums",
              empty ? "bg-paper pl-3 ring-2 ring-gold placeholder:text-ink-2" : "pl-7",
            )}
          />
        </div>
        <button
          type="button"
          onClick={onRemove}
          aria-label={t.add.quickRemove(card.item)}
          className="-mr-2 flex size-12 shrink-0 items-center justify-center rounded-full text-ink-2 outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <X className="size-5" aria-hidden />
        </button>
      </div>
      {showError && (
        <p id={`${amountId}_error`} className="text-[13px] text-danger">
          {t.err[error]}
        </p>
      )}

      <div className="flex flex-wrap gap-x-1.5">
        <Chip aria-pressed={undefined} aria-expanded={open === "category"} onClick={() => toggle("category")}>
          <span aria-hidden>{category?.emoji}</span>
          {category?.name}
        </Chip>
        <Chip aria-pressed={undefined} aria-expanded={open === "date"} onClick={() => toggle("date")}>
          <CalendarDays className="size-3.5" aria-hidden />
          {dayLabel(card.date, today, t.common, t.dates)}
        </Chip>
        {card.paymentSaid && (
          <Chip aria-pressed={undefined} aria-expanded={open === "payment"} onClick={() => toggle("payment")}>
            {t.payment[card.payment]}
          </Chip>
        )}
      </div>

      {open === "category" && (
        <div role="group" aria-label={t.add.categoryLegend} className="flex flex-wrap gap-x-1.5 border-t border-line pt-1.5">
          {categories.map((c) => (
            <Chip
              key={c.id}
              selected={c.id === card.categoryId}
              onClick={() => {
                onChange({ categoryId: c.id });
                setOpen(null);
              }}
            >
              <span aria-hidden>{c.emoji}</span>
              {c.name}
            </Chip>
          ))}
        </div>
      )}
      {open === "date" && (
        <div role="group" aria-label={t.add.whenAria} className="flex flex-wrap gap-x-1.5 border-t border-line pt-1.5">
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
        <div role="group" aria-label={t.add.howAria} className="flex flex-wrap gap-x-1.5 border-t border-line pt-1.5">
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
    </li>
  );
}
