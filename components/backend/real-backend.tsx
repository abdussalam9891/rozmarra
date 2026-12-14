"use client";

import { createItemAction, deleteBillAction, restoreBillAction, saveBillAction } from "@/lib/actions/bills";
import { logAppErrorAction } from "@/lib/actions/spaces";
import { deletedHintShown, markDeletedHintShown } from "@/lib/deleted-hint-storage";
import { budgetBannersClosed, closeBudgetBanner } from "@/lib/budget-banner-storage";
import { familyCardShown, markFamilyCardShown } from "@/lib/family-card-storage";
import { useMemo } from "react";
import { pendingPaise, queueBills, undoQueuedBill, watchQueue } from "@/lib/offline/client";
import { withTimeout, type QueueOwner } from "@/lib/offline/queue";
import { isLongText, type ParseResult } from "@/lib/parse/types";
import { APP_PATHS } from "@/lib/paths";
import { BackendProvider, type Backend } from "./backend-provider";

/** A little more than the server's own limit for the AI (10 s, or 20 s for a long text). */
const parseTimeoutMs = (text: string) => (isLongText(text) ? 25_000 : 15_000);

async function parseExpenses(text: string): Promise<ParseResult> {
  const res = await withTimeout(
    fetch("/api/parse", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
    }),
    parseTimeoutMs(text),
  );
  // Logged out: the request ends up on the login page, which isn't JSON.
  if (!res.ok || !res.headers.get("content-type")?.includes("json")) throw new Error("parse failed");
  return res.json();
}

function realBackend(user: QueueOwner): Backend {
  return {
    paths: APP_PATHS,
    saveBill: saveBillAction,
    deleteBill: deleteBillAction,
    restoreBill: restoreBillAction,
    createItem: createItemAction,
    parseExpenses,
    // Queued bills remember who logged them, so on a shared phone they only sync for that person.
    offline: {
      queue: (inputs, spaceId, maybeSaved) => queueBills(inputs, spaceId, user, maybeSaved),
      undo: undoQueuedBill,
      pendingPaise: (spaceId, day) => pendingPaise(spaceId, day, user.id),
      watch: watchQueue,
    },
    familyCard: { shown: familyCardShown, markShown: markFamilyCardShown },
    budgetBanner: { closed: budgetBannersClosed, close: closeBudgetBanner },
    deletedHint: { shown: deletedHintShown, markShown: markDeletedHintShown },
    logError: (where, message) => void logAppErrorAction(where, message),
  };
}

/** The signed-in app: server actions (Supabase) and the offline queue. */
export function RealBackend({ user, children }: { user: QueueOwner; children: React.ReactNode }) {
  const value = useMemo(() => realBackend({ id: user.id, name: user.name }), [user.id, user.name]);
  return <BackendProvider value={value}>{children}</BackendProvider>;
}
