"use client";

/**
 * Browser side of the offline queue: put a bill in, and push the queue to the server.
 */
import { deleteBillAction, discardBillAction, saveBillAction } from "@/lib/actions/bills";
import type { SaveBillInput } from "@/lib/validation/bills";
import { getQueueStore, QUEUE_CHANGED_EVENT } from "./idb-store";
import {
  belongsTo,
  queueStatus,
  SAVE_TIMEOUT_MS,
  syncQueue,
  toQueued,
  undoQueued,
  withTimeout,
  type QueuedBill,
  type QueueOwner,
  type QueueStatus,
  type SaveOutcome,
  type SyncResult,
} from "./queue";

/**
 * One save: usually one bill, several for a split. `maybeSaved`: the save was
 * sent but timed out, so it may be on the server already (Undo must delete it there).
 */
export async function queueBills(
  inputs: SaveBillInput[],
  spaceId: string,
  owner: QueueOwner,
  maybeSaved = false,
): Promise<void> {
  await getQueueStore().putAll(toQueued(inputs, spaceId, Date.now(), { owner, maybeSaved }));
}

export async function getQueueStatus(userId: string): Promise<QueueStatus> {
  return queueStatus(await getQueueStore().list(), userId);
}

/** What is still waiting here for `day` in this space: the server's total for that day doesn't have it yet. */
export async function pendingPaise(spaceId: string, day: string, userId: string): Promise<number> {
  const queued = await getQueueStore().list();
  return queued.reduce(
    (sum, b) =>
      sum +
      (b.spaceId === spaceId && b.input.spentOn === day && !b.undone && belongsTo(b, userId)
        ? (b.input.totalPaise ?? 0)
        : 0),
    0,
  );
}

/** Calls `onChange` whenever something enters or leaves the queue. Returns the unsubscribe. */
export function watchQueue(onChange: () => void): () => void {
  window.addEventListener(QUEUE_CHANGED_EVENT, onChange);
  return () => window.removeEventListener(QUEUE_CHANGED_EVENT, onChange);
}

async function discard(bill: QueuedBill): Promise<SaveOutcome> {
  const res = await withTimeout(discardBillAction(bill.input, bill.spaceId), SAVE_TIMEOUT_MS);
  return res.ok ? { ok: true } : { ok: false, code: res.code, error: res.error };
}

/**
 * Undo for "Saved offline": drop it from the queue; if it may have reached the
 * server (or synced in the meantime), take it back there too.
 */
export async function undoQueuedBill(id: string): Promise<boolean> {
  return undoQueued(getQueueStore(), id, {
    discard,
    remove: async (billId) => (await deleteBillAction(billId)).ok,
  });
}

/** Everything still queued by `userId` on this phone (for account deletion). */
export async function clearQueueOf(userId: string): Promise<void> {
  const store = getQueueStore();
  for (const bill of await store.list()) {
    if (belongsTo(bill, userId)) await store.remove(bill.id);
  }
}

let running: Promise<SyncResult> | null = null;

/** Push `userId`'s queued bills to the server. One run at a time per tab. */
export function runSync(userId: string): Promise<SyncResult> {
  running ??= syncQueue(
    getQueueStore(),
    async (bill) => {
      const res = await withTimeout(
        saveBillAction(bill.input, bill.spaceId, { insertOnly: true }),
        SAVE_TIMEOUT_MS,
      );
      return res.ok ? { ok: true } : { ok: false, code: res.code, error: res.error };
    },
    { userId, discard },
  ).finally(() => {
    running = null;
  });
  return running;
}
