"use client";

/**
 * Browser side of the offline queue: put a bill in, and push the queue to the server.
 */
import { deleteBillAction, saveBillAction } from "@/lib/actions/bills";
import type { SaveBillInput } from "@/lib/validation/bills";
import { getQueueStore } from "./idb-store";
import { syncQueue, withTimeout, type SyncResult } from "./queue";

/** How long a save may take before we treat it as "no network" and queue it. */
export const SAVE_TIMEOUT_MS = 12_000;

export async function queueBill(input: SaveBillInput, spaceId: string): Promise<void> {
  await getQueueStore().put({ id: input.id, spaceId, input, queuedAt: Date.now(), attempts: 0 });
}

export async function pendingCount(): Promise<number> {
  return (await getQueueStore().list()).length;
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
