"use client";

import { useRef, useState, useTransition } from "react";
import { Wallet } from "lucide-react";
import { FieldError } from "@/components/field-error";
import { useT } from "@/components/i18n/i18n-provider";
import { IconBadge, SectionLabel, SettingsCard, rowClass } from "@/components/settings/settings-ui";
import { SwitchTrack } from "@/components/settings/switch-track";
import { lastMonthSpent, suggestedBudget, type BudgetData } from "@/lib/budget";
import { formatINR, groupAmountInput, paiseToInputValue, parseRupeesToPaise } from "@/lib/money";
import { notify } from "@/lib/notify";
import type { SetBudgetInput } from "@/lib/validation/budget";

type Save = (input: SetBudgetInput) => Promise<{ ok: true } | { ok: false; error: string }>;

const AMOUNT_ID = "budget_amount";

const asText = (paise: number) => groupAmountInput(paiseToInputValue(paise));

/** The starting amount (last month less 10%), or empty without a full last month. */
function suggestionText(data: BudgetData, includeFixed: boolean): string {
  const suggested = suggestedBudget(data, includeFixed);
  return suggested === null ? "" : asText(suggested);
}

/**
 * Settings → Monthly budget. The owner switches it on (the amount starts at
 * last month's spending less 10%), sets the amount and whether monthly bills
 * count, and can switch it off again: from this month on, the past stays as
 * it was. Everyone else sees it read-only. `save` is the server action in the
 * app, the in-memory store in the demo.
 */
export function BudgetSettings({ data, canEdit, save }: { data: BudgetData; canEdit: boolean; save: Save }) {
  const t = useT();
  return (
    <section>
      <SectionLabel>{t.budget.section}</SectionLabel>
      {canEdit ? <OwnerCard data={data} save={save} /> : <ReadOnlyCard data={data} />}
    </section>
  );
}

function ReadOnlyCard({ data }: { data: BudgetData }) {
  const t = useT();
  return (
    <SettingsCard>
      <div className="flex min-h-[52px] items-center gap-3 px-4 py-2.5">
        <IconBadge>
          <Wallet className="size-5" aria-hidden />
        </IconBadge>
        <span className="flex flex-1 flex-col">
          <span>{t.budget.label}</span>
          {data.amountPaise !== null && (
            <span className="text-sm text-ink-2">{data.includeFixed ? t.budget.withFixed : t.budget.dayToDayOnly}</span>
          )}
        </span>
        <span className="shrink-0 text-base font-semibold tabular-nums">
          {data.amountPaise === null ? <span className="font-normal text-ink-2">{t.budget.off}</span> : formatINR(data.amountPaise)}
        </span>
      </div>
      <p className="px-4 py-3 text-sm text-ink-2">{t.budget.ownerOnly}</p>
    </SettingsCard>
  );
}

function OwnerCard({ data, save }: { data: BudgetData; save: Save }) {
  const t = useT();
  const amountRef = useRef<HTMLInputElement>(null);
  const [pending, start] = useTransition();
  // What the home has now (moves with each save, before the page catches up).
  const [saved, setSaved] = useState({ amount: data.amountPaise, includeFixed: data.includeFixed });
  const [open, setOpen] = useState(data.amountPaise !== null);
  const [includeFixed, setIncludeFixed] = useState(data.includeFixed);
  const [amountText, setAmountText] = useState(() =>
    data.amountPaise === null ? suggestionText(data, data.includeFixed) : asText(data.amountPaise),
  );
  // Typed by hand: the suggestion no longer follows the toggle.
  const [typed, setTyped] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const last = lastMonthSpent(data, includeFixed);
  const dirty =
    saved.amount === null || parseRupeesToPaise(amountText) !== saved.amount || includeFixed !== saved.includeFixed;

  function toggleOpen() {
    if (!open) {
      setOpen(true);
      // After the field is drawn.
      requestAnimationFrame(() => amountRef.current?.focus());
      return;
    }
    if (saved.amount === null) {
      setOpen(false);
      setError(null);
      return;
    }
    start(async () => {
      const res = await save({ amount: null, includeFixed });
      if (!res.ok) {
        notify.error(res.error);
        return;
      }
      setSaved({ amount: null, includeFixed });
      setOpen(false);
      setTyped(false);
      setAmountText(suggestionText(data, includeFixed));
      notify.info(t.budget.turnedOff);
    });
  }

  function toggleFixed() {
    const next = !includeFixed;
    setIncludeFixed(next);
    if (!typed && saved.amount === null) setAmountText(suggestionText(data, next));
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    start(async () => {
      const res = await save({ amount: amountText, includeFixed });
      if (!res.ok) {
        setError(res.error);
        amountRef.current?.focus();
        return;
      }
      const amount = parseRupeesToPaise(amountText);
      setError(null);
      setSaved({ amount, includeFixed });
      notify.success(t.budget.saved(formatINR(amount ?? 0)));
    });
  }

  return (
    <SettingsCard>
      <button
        type="button"
        role="switch"
        aria-checked={open}
        disabled={pending}
        onClick={toggleOpen}
        className={rowClass}
      >
        <IconBadge>
          <Wallet className="size-5" aria-hidden />
        </IconBadge>
        <span className="flex flex-1 flex-col">
          <span>{t.budget.label}</span>
          <span className="text-sm text-ink-2 tabular-nums">
            {saved.amount === null ? t.budget.off : formatINR(saved.amount)}
          </span>
        </span>
        <SwitchTrack on={open} />
      </button>

      {open && (
        <form onSubmit={submit} noValidate className="flex flex-col gap-3 px-4 pt-3.5 pb-4">
          <div className="flex flex-col gap-1.5">
            {last !== null && <p className="text-sm text-ink-2 tabular-nums">{t.budget.lastMonth(formatINR(last))}</p>}
            <label htmlFor={AMOUNT_ID} className="text-sm font-medium">
              {t.budget.amountLabel}
            </label>
            <div className="flex h-12 items-center gap-1 rounded-[12px] bg-sunk px-3.5 focus-within:ring-2 focus-within:ring-ring">
              <span className="text-lg text-ink-2" aria-hidden>
                ₹
              </span>
              <input
                ref={amountRef}
                id={AMOUNT_ID}
                inputMode="numeric"
                autoComplete="off"
                enterKeyHint="done"
                maxLength={16}
                value={amountText}
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? `${AMOUNT_ID}_error` : undefined}
                onChange={(e) => {
                  setTyped(true);
                  setError(null);
                  setAmountText(groupAmountInput(e.target.value));
                }}
                className="h-full min-w-0 flex-1 bg-transparent text-lg font-semibold tabular-nums outline-none"
              />
            </div>
            {error && <FieldError id={`${AMOUNT_ID}_error`}>{error}</FieldError>}
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={includeFixed}
            onClick={toggleFixed}
            className="-mx-1 flex min-h-12 items-center gap-3 rounded-[12px] px-1 text-left outline-none focus-visible:bg-brand-soft"
          >
            <span className="flex flex-1 flex-col">
              <span className="text-base">{t.budget.includeFixed}</span>
              <span className="text-sm text-ink-2">{t.budget.includeFixedHint}</span>
            </span>
            <SwitchTrack on={includeFixed} />
          </button>

          {dirty && (
            <button
              type="submit"
              disabled={pending}
              className="h-12 rounded-full bg-primary text-base font-semibold text-primary-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:opacity-60"
            >
              {pending ? t.common.saving : t.budget.save}
            </button>
          )}
        </form>
      )}
    </SettingsCard>
  );
}
