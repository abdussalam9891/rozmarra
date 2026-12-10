"use client";

import { createItemAction, deleteBillAction, restoreBillAction, saveBillAction } from "@/lib/actions/bills";
import { logAppErrorAction } from "@/lib/actions/spaces";
import { familyCardShown, markFamilyCardShown } from "@/lib/family-card-storage";
import { queueBill, undoQueuedBill } from "@/lib/offline/client";
import { APP_PATHS } from "@/lib/paths";
import { BackendProvider, type Backend } from "./backend-provider";

const real: Backend = {
  paths: APP_PATHS,
  saveBill: saveBillAction,
  deleteBill: deleteBillAction,
  restoreBill: restoreBillAction,
  createItem: createItemAction,
  offline: { queue: queueBill, undo: undoQueuedBill },
  familyCard: { shown: familyCardShown, markShown: markFamilyCardShown },
  logError: (where, message) => void logAppErrorAction(where, message),
};

/** The signed-in app: server actions (Supabase) and the offline queue. */
export function RealBackend({ children }: { children: React.ReactNode }) {
  return <BackendProvider value={real}>{children}</BackendProvider>;
}
