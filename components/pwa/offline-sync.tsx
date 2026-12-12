"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { logAppErrorAction } from "@/lib/actions/spaces";
import { useRouter } from "next/navigation";
import { CloudOff, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { useT } from "@/components/i18n/i18n-provider";
import { formatINR } from "@/lib/money";
import { QUEUE_CHANGED_EVENT } from "@/lib/offline/idb-store";
import { getQueueStatus, runSync } from "@/lib/offline/client";
import type { QueueStatus } from "@/lib/offline/queue";

const RETRY_MS = 30_000;
const EMPTY: QueueStatus = { mine: 0, undone: 0, others: [] };

function subscribeOnline(cb: () => void) {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => {
    window.removeEventListener("online", cb);
    window.removeEventListener("offline", cb);
  };
}

/**
 * Syncs the signed-in person's offline queue (on load, when the network returns,
 * when the app comes back to the foreground, and every 30s while anything is
 * pending), and shows a one-line status under the header while offline or while
 * entries are waiting. Entries someone else logged on this phone are kept for
 * them and only listed ("1 entry waiting for Rajesh").
 */
export function OfflineSync({ userId }: { userId: string }) {
  const router = useRouter();
  const t = useT();
  const online = useSyncExternalStore(
    subscribeOnline,
    () => navigator.onLine,
    () => true,
  );
  const [status, setStatus] = useState<QueueStatus>(EMPTY);
  const pending = status.mine;
  // Undos still to finish on the server keep the retries going, but aren't shown.
  const work = status.mine + status.undone;
  const authToastShown = useRef(false);

  const refreshCount = useCallback(() => {
    getQueueStatus(userId).then(setStatus, () => setStatus(EMPTY));
  }, [userId]);

  const sync = useCallback(async () => {
    if (!navigator.onLine) return;
    const now = await getQueueStatus(userId);
    if (now.mine + now.undone === 0) return;
    const res = await runSync(userId);

    if (res.synced.length > 0) {
      toast.success(t.pwa.synced(res.synced.length));
      router.refresh();
    }
    for (const { bill, error } of res.rejected) {
      const amount = bill.input.totalPaise ? formatINR(bill.input.totalPaise) : t.common.priceMissing;
      toast.error(t.pwa.rejected(amount, error), { duration: 15_000 });
      void logAppErrorAction("offline.rejected", error);
    }
    if (res.stopped === "auth" && !authToastShown.current) {
      authToastShown.current = true;
      toast.error(t.pwa.loginToSync);
    }
    refreshCount();
  }, [refreshCount, router, t, userId]);

  useEffect(() => {
    refreshCount();
    void sync();

    const onQueue = () => refreshCount();
    const onOnline = () => void sync();
    const onVisible = () => {
      if (document.visibilityState === "visible") void sync();
    };
    window.addEventListener(QUEUE_CHANGED_EVENT, onQueue);
    window.addEventListener("online", onOnline);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.removeEventListener(QUEUE_CHANGED_EVENT, onQueue);
      window.removeEventListener("online", onOnline);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [refreshCount, sync]);

  useEffect(() => {
    if (work === 0 || !online) return;
    const t = setInterval(() => void sync(), RETRY_MS);
    return () => clearInterval(t);
  }, [work, online, sync]);

  const othersLine = status.others.map((o) => t.pwa.waitingFor(t.common.entries(o.count), o.name)).join(" · ");

  if (online && pending === 0) {
    if (!othersLine) return null;
    return (
      <div
        role="status"
        className="mx-auto flex w-full max-w-md items-center gap-2 border-t bg-notice px-4 py-3 text-sm text-notice-ink"
      >
        <RefreshCw className="size-4 shrink-0" aria-hidden />
        <span className="flex-1">{othersLine}</span>
      </div>
    );
  }

  return (
    <div
      role="status"
      className="mx-auto flex w-full max-w-md flex-wrap items-center gap-x-2 border-t bg-notice px-4 py-1.5 text-sm text-notice-ink"
    >
      {online ? (
        <>
          <RefreshCw className="size-4 shrink-0" aria-hidden />
          <span className="flex-1">
            {t.pwa.pending(t.common.entries(pending))}
          </span>
          <button
            type="button"
            onClick={() => void sync()}
            className="-my-3 h-12 rounded-md px-2 font-medium underline underline-offset-4"
          >
            {t.pwa.syncNow}
          </button>
        </>
      ) : (
        <>
          <CloudOff className="size-4 shrink-0" aria-hidden />
          <span className="flex-1">
            {t.pwa.offline(pending)}
          </span>
        </>
      )}
      {othersLine && <span className="basis-full pb-1 pl-6">{othersLine}</span>}
    </div>
  );
}
