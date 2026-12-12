"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useBackend } from "@/components/backend/backend-provider";
import { useT } from "@/components/i18n/i18n-provider";
import { removeBatch, saveBatch } from "@/lib/bill-batch";
import { todayIST } from "@/lib/dates";
import { formatINR } from "@/lib/money";
import { isNetworkError, SAVE_TIMEOUT_MS, withTimeout } from "@/lib/offline/queue";
import { UNDO_TOAST_MS } from "@/lib/toast";
import type { SaveBillInput } from "@/lib/validation/bills";

type Options = {
  /** Toast texts for this save. */
  text: { saved: string; savedOffline: string; failed: string };
  /** An existing bill: no offline queue, no Undo, no today's total. */
  isEdit?: boolean;
  /** Runs when the bills reached the server, before the toast. */
  onSynced?: () => void;
  /** Extra options for the "Added" toast. */
  toastOptions?: () => { onAutoClose: () => void; onDismiss: () => void };
};

/** `removedIds`: taken back after a half-done save. They stay deleted, so a retry needs new ids. */
export type SaveOutcome = { ok: true } | { ok: false; removedIds: string[] };

/**
 * THE way new and edited bills are saved from the Add screen: the form and the
 * "Likh ke daalo" cards both come through here. All bills of one save go
 * together, survive a dead network, and share one Undo.
 */
export function useSaveBills(spaceId: string, todayPaise: number) {
  const t = useT();
  const backend = useBackend();
  const [saving, setSaving] = useState(false);
  // Save button shows "✓ Added" with a gold coin for a moment after a save.
  const [justSaved, setJustSaved] = useState(0);
  // Running total for today: starts from the server's figure, moves with saves and undos.
  const [todayTotal, setTodayTotal] = useState(todayPaise);

  useEffect(() => {
    if (!justSaved) return;
    const id = setTimeout(() => setJustSaved(0), 1400);
    return () => clearTimeout(id);
  }, [justSaved]);

  function celebrate() {
    setJustSaved(Date.now());
    try {
      navigator.vibrate?.(8);
    } catch {
      // not supported: fine
    }
  }

  // Undo takes back every bill of that save, not just one of them.
  async function undoOffline(ids: string[], offline: NonNullable<typeof backend.offline>) {
    const { failed } = await removeBatch(ids, async (id) =>
      (await offline.undo(id)) ? { ok: true } : { ok: false, error: t.add.undoFailed },
    );
    if (failed) toast.error(failed.error ?? t.add.undoFailedOffline);
    else toast(t.common.deleted);
  }

  async function undo(ids: string[]) {
    const { failed } = await removeBatch(ids, backend.deleteBill);
    if (failed) toast.error(failed.error ?? t.add.undoFailedNet);
    else toast(t.common.deleted);
  }

  /** A save that stopped halfway: take back what was saved, so it's all or nothing. */
  async function rollBack(savedIds: string[]) {
    const { removedIds } = await removeBatch(savedIds, (id) =>
      withTimeout(backend.deleteBill(id), SAVE_TIMEOUT_MS),
    );
    return removedIds;
  }

  async function saveBills(inputs: SaveBillInput[], options: Options): Promise<SaveOutcome> {
    const { text, isEdit = false } = options;
    const ids = inputs.map((b) => b.id);
    let removedIds: string[] = [];

    // New bills survive a dead network: they go to the offline queue and sync later.
    // Edits need the network (the screen came from the server anyway).
    const { offline } = backend;
    // `unsaved`: without the bills that did reach the server. `maybeSaved`: the
    // save was sent but timed out, so it may have landed anyway; the queue then
    // replays it insert-only, and Undo also takes it back on the server.
    async function saveOffline(
      store: NonNullable<typeof offline>,
      unsaved: SaveBillInput[],
      maybeSaved: boolean,
    ) {
      await store.queue(unsaved, spaceId, maybeSaved);
      toast.success(text.savedOffline, {
        action: { label: t.common.undo, onClick: () => void undoOffline(ids, store) },
        duration: UNDO_TOAST_MS,
        ...options.toastOptions?.(),
      });
      celebrate();
    }

    setSaving(true);
    try {
      if (offline && !isEdit && !navigator.onLine) {
        await saveOffline(offline, inputs, false);
        return { ok: true };
      }
      const res = await saveBatch(inputs, (bill) =>
        withTimeout(backend.saveBill(bill, spaceId), SAVE_TIMEOUT_MS),
      );
      if (res.status === "refused") {
        toast.error(res.error);
        return { ok: false, removedIds: await rollBack(res.savedIds) };
      }
      if (res.status === "failed") {
        if (offline && !isEdit && isNetworkError(res.cause, navigator.onLine)) {
          try {
            await saveOffline(offline, res.rest, true);
            return { ok: true };
          } catch {
            // Couldn't even store it on the phone: fall through, the draft stays on screen.
          }
        }
        removedIds = await rollBack(res.savedIds);
        throw res.cause;
      }
      if (isEdit) {
        toast.success(text.saved);
        return { ok: true };
      }
      const today = todayIST();
      const addedToday = inputs.reduce((sum, b) => sum + (b.spentOn === today ? (b.totalPaise ?? 0) : 0), 0);
      const newToday = todayTotal + addedToday;
      setTodayTotal(newToday);
      options.onSynced?.();
      toast.success(text.saved, {
        description: newToday > 0 ? t.add.todayTotal(formatINR(newToday)) : undefined,
        action: {
          label: t.common.undo,
          onClick: () => {
            setTodayTotal((v) => v - addedToday);
            void undo(ids);
          },
        },
        duration: UNDO_TOAST_MS,
        ...options.toastOptions?.(),
      });
      celebrate();
      return { ok: true };
    } catch (err) {
      // The draft (and its ids) is kept, so tapping Save again is safe.
      backend.logError("add.save", err instanceof Error ? err.message : String(err));
      toast.error(text.failed);
      return { ok: false, removedIds };
    } finally {
      setSaving(false);
    }
  }

  return { saveBills, saving, justSaved };
}
