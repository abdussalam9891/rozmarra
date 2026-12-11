"use client";

import { createItemAction, deleteBillAction, restoreBillAction, saveBillAction } from "@/lib/actions/bills";
import { logAppErrorAction } from "@/lib/actions/spaces";
import { familyCardShown, markFamilyCardShown } from "@/lib/family-card-storage";
import { queueBills, undoQueuedBill } from "@/lib/offline/client";
import { withTimeout } from "@/lib/offline/queue";
import type { ParseResult } from "@/lib/parse/types";
import { APP_PATHS } from "@/lib/paths";
import { BackendProvider, type Backend } from "./backend-provider";

/** A little more than the server's own 10 s limit for the AI. */
const PARSE_TIMEOUT_MS = 15_000;

async function parseExpenses(text: string): Promise<ParseResult> {
  const res = await withTimeout(
    fetch("/api/parse", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
    }),
    PARSE_TIMEOUT_MS,
  );
  // Logged out: the request ends up on the login page, which isn't JSON.
  if (!res.ok || !res.headers.get("content-type")?.includes("json")) throw new Error("parse failed");
  return res.json();
}

const real: Backend = {
  paths: APP_PATHS,
  saveBill: saveBillAction,
  deleteBill: deleteBillAction,
  restoreBill: restoreBillAction,
  createItem: createItemAction,
  parseExpenses,
  offline: { queue: queueBills, undo: undoQueuedBill },
  familyCard: { shown: familyCardShown, markShown: markFamilyCardShown },
  logError: (where, message) => void logAppErrorAction(where, message),
};

/** The signed-in app: server actions (Supabase) and the offline queue. */
export function RealBackend({ children }: { children: React.ReactNode }) {
  return <BackendProvider value={real}>{children}</BackendProvider>;
}
