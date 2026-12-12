/**
 * Offline queue for bills: types and the sync algorithm. Storage is injected
 * (IndexedDB in the browser, an in-memory map in tests).
 *
 * Duplicates are impossible by design: every bill carries its client-generated
 * UUID, the queue is keyed by it, and save_bill is idempotent on it. Replays are
 * insert-only: a bill that reached the server but whose reply was lost is left
 * as it is there now, even if someone edited or deleted it in the meantime.
 *
 * Shared phones: each bill remembers who logged it and only syncs while that
 * person is signed in, so it is never saved under someone else's name.
 */
import type { SaveBillInput } from "@/lib/validation/bills";

/** How long a save may take before we treat it as "no network" and queue it. */
export const SAVE_TIMEOUT_MS = 12_000;

/** Who logged a queued bill: their user id, and their name in that home for "waiting for …". */
export type QueueOwner = { id: string; name: string };

export type QueuedBill = {
  id: string;
  /** The space it was logged in, so switching spaces before sync can't misfile it. */
  spaceId: string;
  /** Missing only on bills queued before owners were recorded: those sync for whoever logs in. */
  owner?: QueueOwner;
  input: SaveBillInput;
  queuedAt: number;
  /** Server-side failures so far (not counting "no network"). */
  attempts: number;
  /** It was sent but no reply came in time (12 s): it may already be on the server. */
  maybeSaved?: boolean;
  /** Undone on this phone while it may be on the server: the next sync takes it back there too. */
  undone?: boolean;
};

/** The bills of one save, ready to store. They sync in the order given. */
export function toQueued(
  inputs: SaveBillInput[],
  spaceId: string,
  now: number,
  extra: { owner?: QueueOwner; maybeSaved?: boolean } = {},
): QueuedBill[] {
  return inputs.map((input, i) => ({
    id: input.id,
    spaceId,
    input,
    queuedAt: now + i,
    attempts: 0,
    ...(extra.owner ? { owner: extra.owner } : {}),
    ...(extra.maybeSaved ? { maybeSaved: true } : {}),
  }));
}

/** May `userId` sync this bill? Their own, and old ones that have no owner. */
export function belongsTo(bill: QueuedBill, userId: string): boolean {
  return !bill.owner || bill.owner.id === userId;
}

export type QueueStatus = {
  /** The signed-in person's entries still to save. */
  mine: number;
  /** Their undos still to finish on the server (not shown, but they keep the sync going). */
  undone: number;
  /** Entries other people logged on this phone, kept until they log in here again. */
  others: { name: string; count: number }[];
};

export function queueStatus(bills: QueuedBill[], userId: string): QueueStatus {
  const status: QueueStatus = { mine: 0, undone: 0, others: [] };
  const others = new Map<string, { name: string; count: number }>();
  for (const b of bills) {
    if (!belongsTo(b, userId)) {
      if (b.undone) continue;
      const o = b.owner!;
      const entry = others.get(o.id) ?? { name: o.name, count: 0 };
      entry.count += 1;
      others.set(o.id, entry);
    } else if (b.undone) {
      status.undone += 1;
    } else {
      status.mine += 1;
    }
  }
  status.others = [...others.values()];
  return status;
}

export interface QueueStore {
  list(): Promise<QueuedBill[]>;
  get(id: string): Promise<QueuedBill | undefined>;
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

export type SyncOptions = {
  /** Only this person's bills (and old ones without an owner). Others stay queued. */
  userId?: string;
  /**
   * Takes back an undone bill on the server: makes sure it exists, then deletes
   * it, so a first save that lands even later can't bring it back. Without it,
   * undone bills are left alone.
   */
  discard?: (bill: QueuedBill) => Promise<SaveOutcome>;
};

/**
 * Pushes the queue to the server. `save` must be insert-only (a replay never
 * overwrites what's on the server).
 */
export async function syncQueue(
  store: QueueStore,
  save: (bill: QueuedBill) => Promise<SaveOutcome>,
  options: SyncOptions = {},
): Promise<SyncResult> {
  const { userId, discard } = options;
  const result: SyncResult = { synced: [], rejected: [], stopped: null };
  const bills = (await store.list())
    .filter((b) => userId === undefined || belongsTo(b, userId))
    .filter((b) => !b.undone || discard)
    .sort((a, b) => a.queuedAt - b.queuedAt);

  for (const bill of bills) {
    let outcome: SaveOutcome;
    try {
      outcome = bill.undone ? await discard!(bill) : await save(bill);
    } catch {
      // fetch failed: still offline (or the server is unreachable). Try again later.
      result.stopped = "offline";
      break;
    }

    if (outcome.ok) {
      // Undo tapped while this save was on its way: keep it, so the next run takes it back.
      if (!bill.undone && (await store.get(bill.id))?.undone) continue;
      await store.remove(bill.id);
      if (!bill.undone) result.synced.push(bill);
      continue;
    }

    if (outcome.code === "auth") {
      result.stopped = "auth";
      break;
    }

    if (outcome.code === "invalid" || bill.attempts + 1 >= MAX_SERVER_ATTEMPTS) {
      await store.remove(bill.id);
      if (!bill.undone) result.rejected.push({ bill, error: outcome.error });
      continue;
    }

    // Re-read, so an Undo tapped meanwhile isn't overwritten.
    const current = (await store.get(bill.id)) ?? bill;
    await store.put({ ...current, attempts: bill.attempts + 1 });
  }

  return result;
}

/**
 * Undo for "Saved offline". Not sent yet: just drop it. Maybe on the server
 * (the save timed out): mark it undone and take it back there now, or on the
 * next sync if there's no network. Not queued any more (it synced): delete it
 * on the server. Returns false when the server refused.
 */
export async function undoQueued(
  store: QueueStore,
  id: string,
  remote: {
    discard: (bill: QueuedBill) => Promise<SaveOutcome>;
    remove: (id: string) => Promise<boolean>;
  },
): Promise<boolean> {
  const bill = await store.get(id);
  if (!bill) return remote.remove(id);
  if (bill.undone) return true;
  if (!bill.maybeSaved) {
    await store.remove(id);
    return true;
  }
  await store.put({ ...bill, undone: true });
  try {
    const res = await remote.discard(bill);
    if (res.ok || res.code === "invalid") await store.remove(id);
  } catch {
    // No network: it stays marked undone and the next sync finishes it.
  }
  return true;
}

/** In-memory store, for tests and as a fallback when IndexedDB is unavailable. */
export function memoryStore(initial: QueuedBill[] = []): QueueStore & { all(): QueuedBill[] } {
  const map = new Map(initial.map((b) => [b.id, b]));
  return {
    async list() {
      return [...map.values()];
    },
    async get(id) {
      return map.get(id);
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
 * than `ms`. Phones on weak signal often report online while requests hang. The
 * request may still land later: callers queue such bills as `maybeSaved`.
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
