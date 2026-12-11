/**
 * One tap on Save can make several bills (a split). These keep them together:
 * all are saved or none, and Undo takes back every one.
 */
import type { SaveBillInput } from "@/lib/validation/bills";

type Reply = { ok: true } | { ok: false; error: string };

export type BatchResult =
  | { status: "saved" }
  /** The server said no. */
  | { status: "refused"; error: string; savedIds: string[] }
  /** No reply (usually no network). `rest` includes the bill that got no reply. */
  | { status: "failed"; cause: unknown; savedIds: string[]; rest: SaveBillInput[] };

/** Saves in order and stops at the first one that doesn't go through. */
export async function saveBatch(
  bills: SaveBillInput[],
  save: (bill: SaveBillInput) => Promise<Reply>,
): Promise<BatchResult> {
  const savedIds: string[] = [];
  for (const [i, bill] of bills.entries()) {
    let res: Reply;
    try {
      res = await save(bill);
    } catch (cause) {
      return { status: "failed", cause, savedIds, rest: bills.slice(i) };
    }
    if (!res.ok) return { status: "refused", error: res.error, savedIds };
    savedIds.push(bill.id);
  }
  return { status: "saved" };
}

export type RemoveResult = {
  removedIds: string[];
  /** First failure, if any. `error` is null when there was no reply at all. */
  failed: { error: string | null } | null;
};

/** Removes every bill of one save. A failure doesn't stop the others. */
export async function removeBatch(
  ids: string[],
  remove: (id: string) => Promise<Reply>,
): Promise<RemoveResult> {
  const result: RemoveResult = { removedIds: [], failed: null };
  for (const id of ids) {
    try {
      const res = await remove(id);
      if (res.ok) result.removedIds.push(id);
      else result.failed ??= { error: res.error };
    } catch {
      result.failed ??= { error: null };
    }
  }
  return result;
}
