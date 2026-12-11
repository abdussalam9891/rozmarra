"use client";

/**
 * Browser side of the offline queue: put a bill in, and push the queue to the server.
 */
import { deleteBillAction, saveBillAction } from "@/lib/actions/bills";
import type { SaveBillInput } from "@/lib/validation/bills";
import { getQueueStore, QUEUE_CHANGED_EVENT } from "./idb-store";
import { SAVE_TIMEOUT_MS, syncQueue, toQueued, withTimeout, type SyncResult } from "./queue";

/** One save: usually one bill, several for a split. */
export async function queueBills(inputs: SaveBillInput[], spaceId: string): Promise<void> {
  await getQueueStore().putAll(toQueued(inputs, spaceId, Date.now()));
}

export async function pendingCount(): Promise<number> {
  return (await getQueueStore().list()).length;
}

/** What is still waiting here for `day` in this space: the server's total for that day doesn't have it yet. */
export async function pendingPaise(spaceId: string, day: string): Promise<number> {
  const queued = await getQueueStore().list();
  return queued.reduce(
    (sum, b) => sum + (b.spaceId === spaceId && b.input.spentOn === day ? (b.input.totalPaise ?? 0) : 0),
    0,
  );
}

/** Calls `onChange` whenever something enters or leaves the queue. Returns the unsubscribe. */
export function watchQueue(onChange: () => void): () => void {
  window.addEventListener(QUEUE_CHANGED_EVENT, onChange);
  return () => window.removeEventListener(QUEUE_CHANGED_EVENT, onChange);
}

/**
 * Undo for "Saved offline": drop it from the queue, or, if it synced in the
 * meantime, soft-delete it on the server.
 */
export async function undoQueuedBill(id: string): Promise<boolean> {
  const store = getQueueStore();
  if ((await store.list()).some((b) => b.id === id)) {
    await store.remove(id);
    return true;
  }
  const res = await deleteBillAction(id);
  return res.ok;
}

let running: Promise<SyncResult> | null = null;

/** Push queued bills to the server. One run at a time per tab. */
export function runSync(): Promise<SyncResult> {
  running ??= syncQueue(getQueueStore(), async (bill) => {
    const res = await withTimeout(saveBillAction(bill.input, bill.spaceId), SAVE_TIMEOUT_MS);
    return res.ok ? { ok: true } : { ok: false, code: res.code, error: res.error };
  }).finally(() => {
    running = null;
  });
  return running;
}
