"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { notify } from "@/lib/notify";
import { useT } from "@/components/i18n/i18n-provider";
import { postDueRecurringAction } from "@/lib/actions/recurring";

/**
 * Once a day per phone and space: add any rent/EMI/fees that came due, then
 * refresh so they show up. Silent when there's nothing to add.
 */
export function RecurringRunner({ spaceId }: { spaceId: string }) {
  const router = useRouter();
  const t = useT();

  useEffect(() => {
    const key = `rz-rec-${spaceId}`;
    const today = new Date().toDateString();
    try {
      if (localStorage.getItem(key) === today) return;
    } catch {
      // Storage blocked: run anyway; the database makes it idempotent.
    }
    void postDueRecurringAction(spaceId).then((n) => {
      try {
        localStorage.setItem(key, today);
      } catch {}
      if (n > 0) {
        notify.success(t.recurring.posted(n));
        router.refresh();
      }
    });
  }, [spaceId, router, t]);

  return null;
}
