"use client";

import { useRef } from "react";
import { CalendarDays, NotebookPen } from "lucide-react";
import { Input } from "@/components/ui/input";
import { PAYMENT_LABELS, PAYMENT_MODES, type PaymentMode } from "@/lib/bill-draft";
import { dayLabel, todayIST, type ISODate } from "@/lib/dates";
import { Chip } from "./chip";

export type DateChoice = { kind: "today" } | { kind: "yesterday" } | { kind: "date"; value: ISODate };

type Props = {
  date: DateChoice;
  onDateChange: (d: DateChoice) => void;
  paymentMode: PaymentMode;
  onPaymentModeChange: (m: PaymentMode) => void;
  note: string;
  onNoteChange: (n: string) => void;
  noteOpen: boolean;
  onNoteOpen: () => void;
};

/** Date (Aaj / Kal / pick), payment mode, and an optional note. */
export function BillMetaRow(props: Props) {
  const { date, onDateChange, paymentMode, onPaymentModeChange } = props;
  const dateInput = useRef<HTMLInputElement>(null);
  const today = todayIST();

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
    <div className="flex flex-col gap-3">
      <div className="flex gap-2 overflow-x-auto px-4 [scrollbar-width:none]" aria-label="Kab?">
        <Chip selected={date.kind === "today"} onClick={() => onDateChange({ kind: "today" })}>
          Aaj
        </Chip>
        <Chip
          selected={date.kind === "yesterday"}
          onClick={() => onDateChange({ kind: "yesterday" })}
        >
          Kal
        </Chip>
        <Chip selected={date.kind === "date"} onClick={openPicker} className="relative">
          <CalendarDays className="size-4" aria-hidden />
          {date.kind === "date" ? dayLabel(date.value, today) : "Date chuno"}
          <input
            ref={dateInput}
            type="date"
            tabIndex={-1}
            aria-label="Date chuno"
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
      </div>

      <div className="flex gap-2 overflow-x-auto px-4 [scrollbar-width:none]" aria-label="Kaise diya?">
        {PAYMENT_MODES.map((m) => (
          <Chip key={m} selected={paymentMode === m} onClick={() => onPaymentModeChange(m)}>
            {PAYMENT_LABELS[m]}
          </Chip>
        ))}
        {!props.noteOpen && (
          <Chip onClick={props.onNoteOpen}>
            <NotebookPen className="size-4" aria-hidden />
            Note
          </Chip>
        )}
      </div>

      {props.noteOpen && (
        <div className="px-4">
          <label htmlFor="bill_note" className="sr-only">
            Note
          </label>
          <Input
            id="bill_note"
            autoFocus
            maxLength={200}
            placeholder="Note (jaise: Sharma ji ki dukaan)"
            value={props.note}
            onChange={(e) => props.onNoteChange(e.target.value)}
            className="h-12 text-base"
          />
        </div>
      )}
    </div>
  );
}
