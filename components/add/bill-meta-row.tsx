"use client";

import { useRef, useState } from "react";
import { CalendarDays, NotebookPen } from "lucide-react";
import { useT } from "@/components/i18n/i18n-provider";
import { Input } from "@/components/ui/input";
import {
  PAYMENT_MODES,
  type DateChoice,
  type PaymentMode,
} from "@/lib/bill-draft";
import { dayLabel, todayIST } from "@/lib/dates";
import { Chip } from "./chip";

export type { DateChoice };

type Props = {
  date: DateChoice;
  onDateChange: (d: DateChoice) => void;
  paymentMode: PaymentMode;
  onPaymentModeChange: (m: PaymentMode) => void;
  note: string;
  onNoteChange: (n: string) => void;
  noteOpen: boolean;
  onNoteOpen: () => void;
  /** "Other" is picked: the note is being asked for under the tiles instead. */
  noteAbove: boolean;
};

/** Aaj / Kal / pick a date. */
export function DateChips({ date, onDateChange }: Pick<Props, "date" | "onDateChange">) {
  const dateInput = useRef<HTMLInputElement>(null);
  const today = todayIST();
  const t = useT();
  const dayWords = { today: t.common.today, yesterday: t.common.yesterday };

  function openPicker() {
    const el = dateInput.current;
    if (!el) return;
    try {
      el.showPicker();
    } catch {
      el.focus(); // older browsers: the focused native input opens its own picker
    }
  }

  return (
    <>
      <Chip selected={date.kind === "today"} onClick={() => onDateChange({ kind: "today" })}>
        {t.common.today}
      </Chip>
      <Chip
        selected={date.kind === "yesterday"}
        onClick={() => onDateChange({ kind: "yesterday" })}
      >
        {t.common.yesterday}
      </Chip>
      <Chip selected={date.kind === "date"} onClick={openPicker} className="relative">
        <CalendarDays className="size-3.5" aria-hidden />
        {date.kind === "date" ? dayLabel(date.value, today, dayWords, t.dates) : t.add.pickDate}
        <input
          ref={dateInput}
          type="date"
          tabIndex={-1}
          aria-label={t.add.pickDate}
          max={today}
          min="2000-01-01"
          value={date.kind === "date" ? date.value : ""}
          onChange={(e) => {
            const v = e.target.value;
            if (!v) return;
            if (v === today) onDateChange({ kind: "today" });
            else onDateChange({ kind: "date", value: v });
          }}
          className="pointer-events-none absolute inset-0 opacity-0"
        />
      </Chip>
    </>
  );
}

/** Date (Aaj / Kal / pick), payment mode, and an optional note. */
export function BillMetaRow(props: Props) {
  const { date, onDateChange, paymentMode, onPaymentModeChange } = props;
  const t = useT();
  // The note can also be open without a tap (a saved one, in Edit): then it leaves the cursor alone.
  const [noteTapped, setNoteTapped] = useState(false);

  return (
    <div className="flex flex-col">
      <div className="flex gap-1.5 overflow-x-auto px-5 [scrollbar-width:none]" aria-label={t.add.whenAria}>
        <DateChips date={date} onDateChange={onDateChange} />
      </div>

      <div className="flex gap-1.5 overflow-x-auto px-5 [scrollbar-width:none]" aria-label={t.add.howAria}>
        {PAYMENT_MODES.map((m) => (
          <Chip key={m} selected={paymentMode === m} onClick={() => onPaymentModeChange(m)}>
            {t.payment[m]}
          </Chip>
        ))}
        {!props.noteOpen && !props.noteAbove && (
          <Chip
            onClick={() => {
              setNoteTapped(true);
              props.onNoteOpen();
            }}
          >
            <NotebookPen className="size-3.5" aria-hidden />
            {t.add.note}
          </Chip>
        )}
      </div>

      {props.noteOpen && !props.noteAbove && (
        <div className="px-5 pt-1.5">
          <label htmlFor="bill_note" className="sr-only">
            {t.add.note}
          </label>
          <Input
            id="bill_note"
            autoFocus={noteTapped}
            onBlur={() => setNoteTapped(false)}
            maxLength={200}
            placeholder={t.add.notePlaceholder}
            value={props.note}
            onChange={(e) => props.onNoteChange(e.target.value)}
            className="h-12 rounded-[14px] border-transparent bg-surface px-4 text-base"
          />
        </div>
      )}
    </div>
  );
}
