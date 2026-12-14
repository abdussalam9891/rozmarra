"use client";

import { useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { Gauge } from "lucide-react";
import { useBackend } from "@/components/backend/backend-provider";
import { useT } from "@/components/i18n/i18n-provider";
import { BUDGET_SLOT_ID } from "@/components/app-shell/header-today";
import {
  bannerLevel,
  budgetAlertLevels,
  statusOf,
  type BudgetData,
  type BudgetLevel,
  type BudgetStatus,
} from "@/lib/budget";
import { todayIST } from "@/lib/dates";
import { budgetLine } from "@/lib/budget-text";
import { formatINR } from "@/lib/money";
import { cn } from "@/lib/utils";

/**
 * The budget on Add: one muted line in the header ("₹1,240 bacha · roz ₹62
 * tak", or "₹340 upar" in burnt orange), and the month's alert banner. Nothing
 * at all without a budget.
 */
export function AddBudget({ spaceId, data }: { spaceId: string; data: BudgetData | null }) {
  const status = data ? statusOf(data, todayIST()) : null;
  if (!data || !status) return null;
  return (
    <>
      <HeaderBudget status={status} />
      <BudgetBanner spaceId={spaceId} month={data.month} status={status} />
    </>
  );
}

const noSubscribe = () => () => {};
const findSlot = () => document.getElementById(BUDGET_SLOT_ID);

function HeaderBudget({ status }: { status: BudgetStatus }) {
  const t = useT();
  const { paths } = useBackend();
  const slot = useSyncExternalStore(noSubscribe, findSlot, () => null);
  if (!slot) return null;
  const { text, over } = budgetLine(t, status);
  return createPortal(
    // The 18px line gets a 44px tap area that doesn't move anything around it.
    <Link
      href={`${paths.insights}#budget`}
      aria-label={`${text}. ${t.budget.seeBudget}`}
      className={cn(
        "relative block truncate text-sm leading-[18px] tabular-nums outline-none focus-visible:underline",
        "before:absolute before:inset-x-0 before:-top-[13px] before:-bottom-[13px] before:content-['']",
        over ? "font-medium text-danger" : "text-ink-2",
      )}
    >
      {text}
    </Link>,
    slot,
  );
}

// Closing a banner tells the other budget banners on screen to read again.
const listeners = new Set<() => void>();
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

function BudgetBanner({ spaceId, month, status }: { spaceId: string; month: string; status: BudgetStatus }) {
  const t = useT();
  const { budgetBanner } = useBackend();
  // Read on the phone only (the server can't know): "[]" vs "null" keeps the snapshot stable.
  const closedJson = useSyncExternalStore(
    subscribe,
    () => JSON.stringify(budgetBanner.closed(spaceId, month)),
    () => "null",
  );
  if (closedJson === "null") return null;
  const level = bannerLevel(budgetAlertLevels(status), JSON.parse(closedJson) as BudgetLevel[]);
  if (!level) return null;

  // The header already says per day; the banner keeps to what's left and for how long.
  const detail = [
    ...(level === "100" ? [] : [t.budget.left(formatINR(Math.max(0, status.remainingPaise)))]),
    t.budget.daysLeft(status.daysLeft),
  ];

  return (
    <div role="status" className="rz-enter mx-5 mb-3 flex items-start gap-3 rounded-[14px] bg-notice px-3.5 py-2.5 text-notice-ink">
      <Gauge className="mt-0.5 size-5 shrink-0" aria-hidden />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <p className="text-sm font-medium">{t.budget.banner[level]}</p>
        {/* Each part stays on one line: "18 din baaki" never breaks in two. */}
        <p className="text-sm tabular-nums">
          {detail.map((part, i) => (
            <span key={part} className="whitespace-nowrap">
              {i > 0 && " · "}
              {part}
            </span>
          ))}
        </p>
      </div>
      <button
        type="button"
        onClick={() => {
          budgetBanner.close(spaceId, month, level);
          listeners.forEach((l) => l());
        }}
        className="-my-1 -mr-1.5 min-h-11 shrink-0 rounded-full px-3 text-sm font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring active:bg-ink/5"
      >
        {t.budget.bannerOk}
      </button>
    </div>
  );
}
