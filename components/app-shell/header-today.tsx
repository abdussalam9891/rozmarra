"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";
import { useBackend } from "@/components/backend/backend-provider";
import { CountTo } from "@/components/count-to";
import { useT } from "@/components/i18n/i18n-provider";
import { todayIST } from "@/lib/dates";

const SLOT_ID = "rz-header-today";

/**
 * The line under the home's name, on Add only. The header is drawn before the
 * screen's data is there, so it keeps the room and the screen fills it in.
 */
export function HeaderTodaySlot() {
  const pathname = usePathname();
  const { paths } = useBackend();
  if (pathname !== paths.add) return null;
  return <div id={SLOT_ID} className="mt-0.5 h-[21px] text-[13px] leading-[18px] text-ink-2 tabular-nums" />;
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
