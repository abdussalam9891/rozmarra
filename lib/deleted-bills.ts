/**
 * "Recently deleted" (Settings) and the daily purge. Deleted bills stay
 * restorable for KEEP_DELETED_DAYS, then the cron removes them for good.
 * The SQL side is in supabase/migrations/*_recently_deleted.sql.
 */
import type { ISODate } from "@/lib/dates";

/** Same 30 days as space_deleted_bills() and purge_deleted_bills() in SQL. */
export const KEEP_DELETED_DAYS = 30;

/** sessionStorage flag: Recently deleted was opened from Settings, so its ← can go back in history. */
export const OPENED_DELETED_KEY = "rz-deleted-from-settings";

const DAY_MS = 24 * 60 * 60 * 1000;

export type DeletedBill = {
  id: string;
  spentOn: ISODate;
  deletedAt: string;
  /** null = price missing */
  totalPaise: number | null;
  /** What was bought: items, else note, else category (as in History). */
  title: string;
  categoryName: string;
  categoryEmoji: string;
  addedByName: string | null;
  /** The adder or the home's owner. */
  canRestore: boolean;
};

/**
 * Whole days until a bill deleted at `deletedAt` is removed for good, at least 1
 * (it is still listed, so it is still there; the cron runs once a day).
 */
export function daysLeft(deletedAt: string, now: Date = new Date()): number {
  const goneAt = new Date(deletedAt).getTime() + KEEP_DELETED_DAYS * DAY_MS;
  if (Number.isNaN(goneAt)) return KEEP_DELETED_DAYS;
  return Math.min(KEEP_DELETED_DAYS, Math.max(1, Math.ceil((goneAt - now.getTime()) / DAY_MS)));
}

/** One purge_deleted_bills(limit) call: how many bills it removed. */
export type PurgeBatch = (limit: number) => Promise<number>;

export const PURGE_BATCH_SIZE = 500;
/** Upper bound per cron run (20 × 500 = 10,000 bills); anything left goes the next day. */
export const PURGE_MAX_BATCHES = 20;

/**
 * Calls the purge in batches until a batch comes back short (nothing left) or
 * the per-run cap is reached. A failing batch stops the run; what was removed
 * before it stays removed.
 */
export async function purgeInBatches(
  batch: PurgeBatch,
  { size = PURGE_BATCH_SIZE, maxBatches = PURGE_MAX_BATCHES } = {},
): Promise<{ removed: number; batches: number; done: boolean }> {
  let removed = 0;
  for (let i = 1; i <= maxBatches; i++) {
    const n = await batch(size);
    removed += n;
    if (n < size) return { removed, batches: i, done: true };
  }
  return { removed, batches: maxBatches, done: false };
}
