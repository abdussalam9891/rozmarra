/**
 * Offline queue for bills: types and the sync algorithm. Storage is injected
 * (IndexedDB in the browser, an in-memory map in tests).
 *
 * Duplicates are impossible by design: every bill carries its client-generated
 * UUID, the queue is keyed by it, and save_bill is idempotent on it. A bill that
 * reached the server but whose reply was lost is simply saved again (same row).
 */
import type { SaveBillInput } from "@/lib/validation/bills";

/** How long a save may take before we treat it as "no network" and queue it. */
export const SAVE_TIMEOUT_MS = 12_000;

export type QueuedBill = {
  id: string;
  /** The space it was logged in, so switching spaces before sync can't misfile it. */
  spaceId: string;
  input: SaveBillInput;
  queuedAt: number;
  /** Server-side failures so far (not counting "no network"). */
  attempts: number;
};

/** The bills of one save, ready to store. They sync in the order given. */
export function toQueued(inputs: SaveBillInput[], spaceId: string, now: number): QueuedBill[] {
  return inputs.map((input, i) => ({ id: input.id, spaceId, input, queuedAt: now + i, attempts: 0 }));
}

export interface QueueStore {
  list(): Promise<QueuedBill[]>;
  put(bill: QueuedBill): Promise<void>;
  /** All or nothing, for the bills of one split. */
  putAll(bills: QueuedBill[]): Promise<void>;
  remove(id: string): Promise<void>;
}

/**
 * What the server said. `invalid` will never succeed (drop it and tell the user);
 * `auth` and `server` may succeed later (keep it).
 */
export type SaveOutcome =
  | { ok: true }
  | { ok: false; code: "invalid" | "auth" | "server"; error: string };

export type SyncResult = {
  synced: QueuedBill[];
  rejected: { bill: QueuedBill; error: string }[];
  /** Stopped early: no network or not logged in. Remaining bills stay queued. */
  stopped: "offline" | "auth" | null;
};

/** After this many server errors a bill is given up on, so one bad entry can't block forever. */
export const MAX_SERVER_ATTEMPTS = 5;

export async function syncQueue(
  store: QueueStore,
  save: (bill: QueuedBill) => Promise<SaveOutcome>,
): Promise<SyncResult> {
  const result: SyncResult = { synced: [], rejected: [], stopped: null };
  const bills = (await store.list()).sort((a, b) => a.queuedAt - b.queuedAt);

  for (const bill of bills) {
    let outcome: SaveOutcome;
    try {
      outcome = await save(bill);
    } catch {
      // fetch failed: still offline (or the server is unreachable). Try again later.
      result.stopped = "offline";
      break;
    }

    if (outcome.ok) {
      await store.remove(bill.id);
      result.synced.push(bill);
      continue;
    }

    if (outcome.code === "auth") {
      result.stopped = "auth";
      break;
    }

    if (outcome.code === "invalid" || bill.attempts + 1 >= MAX_SERVER_ATTEMPTS) {
      await store.remove(bill.id);
      result.rejected.push({ bill, error: outcome.error });
      continue;
    }

    await store.put({ ...bill, attempts: bill.attempts + 1 });
  }

  return result;
}

/** In-memory store, for tests and as a fallback when IndexedDB is unavailable. */
export function memoryStore(initial: QueuedBill[] = []): QueueStore & { all(): QueuedBill[] } {
  const map = new Map(initial.map((b) => [b.id, b]));
  return {
    async list() {
      return [...map.values()];
    },
    async put(bill) {
      map.set(bill.id, bill);
    },
    async putAll(bills) {
      for (const b of bills) map.set(b.id, b);
    },
    async remove(id) {
      map.delete(id);
    },
    all() {
      return [...map.values()];
    },
  };
}

/**
 * Rejects with a TypeError (treated as "no network") if `promise` takes longer
 * than `ms`. Phones on weak signal often report online while requests hang; a
 * late reply is harmless because the bill id makes the save idempotent.
 */
export function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => reject(new TypeError(`Timed out after ${ms}ms`)), ms);
    promise.then(
      (v) => {
        clearTimeout(t);
        resolve(v);
      },
      (e) => {
        clearTimeout(t);
        reject(e);
      },
    );
  });
}

/**
 * True when a failed server-action call means "no network" rather than a bug.
 * The browser rejects with a TypeError ("Failed to fetch" / "Load failed" /
 * "NetworkError…") when the request never got a response.
 */
export function isNetworkError(err: unknown, online: boolean): boolean {
  if (!online) return true;
  return err instanceof TypeError;
}
