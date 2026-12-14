"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";
import { useBackend } from "@/components/backend/backend-provider";
import { CountTo } from "@/components/count-to";
import { useT } from "@/components/i18n/i18n-provider";
import { todayIST } from "@/lib/dates";

const SLOT_ID = "rz-header-today";
/** Where the budget line goes (components/budget/add-budget.tsx). */
export const BUDGET_SLOT_ID = "rz-header-budget";

/**
 * The line under the home's name, on Add only. The header is drawn before the
 * screen's data is there, so it keeps the room and the screen fills it in.
 */
export function HeaderTodaySlot() {
  const pathname = usePathname();
  const { paths } = useBackend();
  if (pathname !== paths.add) return null;
  return <div id={SLOT_ID} className="mt-0.5 h-[21px] text-sm leading-[18px] text-ink-2 tabular-nums" />;
}

/**
 * A full-width row under the header, on Add only: the budget line, when the
 * home has a budget. Empty, it takes no room.
 */
export function HeaderBudgetSlot() {
  const pathname = usePathname();
  const { paths } = useBackend();
  if (pathname !== paths.add) return null;
  return <div id={BUDGET_SLOT_ID} className="mx-auto -mt-1 w-full max-w-md px-5 pb-3 empty:hidden" />;
}

const noSubscribe = () => () => {};
const findSlot = () => document.getElementById(SLOT_ID);

/** "Aaj ₹1,240" in the header. Follows every save and Undo, also without network. */
export function HeaderToday({ paise, spaceId }: { paise: number; spaceId: string }) {
  const t = useT();
  const { offline } = useBackend();
  const slot = useSyncExternalStore(noSubscribe, findSlot, () => null);
  const [waiting, setWaiting] = useState(0);

  useEffect(() => {
    if (!offline) return;
    const read = () => void offline.pendingPaise(spaceId, todayIST()).then(setWaiting, () => setWaiting(0));
    read();
    return offline.watch(read);
  }, [offline, spaceId]);

  if (!slot) return null;
  return createPortal(
    <span className="inline-block border-b-3 border-gold">
      <CountTo paise={paise + waiting} format={t.add.todayShort} />
    </span>,
    slot,
  );
}
