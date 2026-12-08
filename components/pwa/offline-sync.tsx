"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { CloudOff, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { formatINR } from "@/lib/money";
import { QUEUE_CHANGED_EVENT } from "@/lib/offline/idb-store";
import { pendingCount, runSync } from "@/lib/offline/client";

const RETRY_MS = 30_000;

function subscribeOnline(cb: () => void) {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => {
    window.removeEventListener("online", cb);
    window.removeEventListener("offline", cb);
  };
}

/**
 * Syncs the offline queue (on load, when the network returns, when the app comes
 * back to the foreground, and every 30s while anything is pending), and shows a
 * one-line status under the header while offline or while entries are waiting.
 */
export function OfflineSync() {
  const router = useRouter();
  const online = useSyncExternalStore(
    subscribeOnline,
    () => navigator.onLine,
    () => true,
  );
  const [pending, setPending] = useState(0);
  const authToastShown = useRef(false);

  const refreshCount = useCallback(() => {
    pendingCount().then(setPending, () => setPending(0));
  }, []);

  const sync = useCallback(async () => {
    if (!navigator.onLine) return;
    if ((await pendingCount()) === 0) return;
    const res = await runSync();

    if (res.synced.length > 0) {
      toast.success(
        res.synced.length === 1
          ? "1 offline entry sync ho gayi"
          : `${res.synced.length} offline entries sync ho gayi`,
      );
      router.refresh();
    }
    for (const { bill, error } of res.rejected) {
      const amount = bill.input.totalPaise ? formatINR(bill.input.totalPaise) : "Price missing";
      toast.error(`${amount} wali offline entry save nahi hui: ${error}`, { duration: 15_000 });
    }
    if (res.stopped === "auth" && !authToastShown.current) {
      authToastShown.current = true;
      toast.error("Offline entries sync karne ke liye dobara login karo.");
    }
    refreshCount();
  }, [refreshCount, router]);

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
    if (pending === 0 || !online) return;
    const t = setInterval(() => void sync(), RETRY_MS);
    return () => clearInterval(t);
  }, [pending, online, sync]);

  if (online && pending === 0) return null;

  return (
    <div
      role="status"
      className="mx-auto flex w-full max-w-md items-center gap-2 border-t bg-amber-50 px-4 py-1.5 text-sm text-amber-900"
    >
      {online ? (
        <>
          <RefreshCw className="size-4 shrink-0" aria-hidden />
          <span className="flex-1">
            {pending === 1 ? "1 entry" : `${pending} entries`} sync baaki
          </span>
          <button
            type="button"
            onClick={() => void sync()}
            className="-my-1.5 h-10 rounded-md px-2 font-medium underline underline-offset-4"
          >
            Abhi sync karo
          </button>
        </>
      ) : (
        <>
          <CloudOff className="size-4 shrink-0" aria-hidden />
          <span className="flex-1">
            Offline ho. Entries phone pe save hongi
            {pending > 0 && ` (${pending} baaki)`}.
          </span>
        </>
      )}
    </div>
  );
}
