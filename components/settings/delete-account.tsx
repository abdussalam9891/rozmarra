"use client";

import { useState, useTransition } from "react";
import { UserX } from "lucide-react";
import { notify } from "@/lib/notify";
import { useT } from "@/components/i18n/i18n-provider";
import { clearAllOfflineData } from "@/components/pwa/clear-offline-data";
import { deleteAccountAction, signOutAction } from "@/lib/actions/spaces";
import { cn } from "@/lib/utils";
import { IconBadge, RowChevron, SettingsCard, rowClass } from "./settings-ui";

const pill =
  "flex h-12 w-full items-center justify-center rounded-full px-4 text-base font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface disabled:bg-sunk disabled:text-ink-3";

/**
 * Last thing on Settings. The one action that can't have an Undo toast, so the
 * row first opens to say what will be deleted; the real button is inside.
 */
export function DeleteAccount({ userId }: { userId: string }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  function deleteAccount() {
    startTransition(async () => {
      try {
        const res = await deleteAccountAction();
        if (!res.ok) {
          notify.error(res.error ?? t.err.generic);
          return;
        }
      } catch {
        notify.error(t.err.generic);
        return;
      }
      await clearAllOfflineData(userId);
      notify.success(t.settings.accountDeleted);
      await signOutAction(); // clears the session cookies and goes to /login
    });
  }

  return (
    <SettingsCard>
      <button
        type="button"
        aria-expanded={open}
        disabled={pending}
        onClick={() => setOpen((v) => !v)}
        className={cn(rowClass, "text-ink-2")}
      >
        <IconBadge>
          <UserX className="size-5" aria-hidden />
        </IconBadge>
        <span className="flex-1">{t.settings.deleteAccount}</span>
        <span className={cn("transition-transform duration-[var(--dur-state)]", open && "rotate-90")}>
          <RowChevron />
        </span>
      </button>

      {open && (
        <div className="flex flex-col gap-4 p-4">
          <p className="text-base font-semibold text-danger">{t.settings.deleteIntro}</p>
          <ul className="flex list-disc flex-col gap-2 pl-5 text-base text-ink-2 marker:text-ink-3">
            {t.settings.deletePoints.map((point) => (
              <li key={point}>{point}</li>
            ))}
          </ul>
          <p className="text-base">{t.settings.deleteExportHint}</p>
          <div className="flex flex-col gap-2">
            <button type="button" disabled={pending} onClick={() => setOpen(false)} className={cn(pill, "bg-ink text-paper")}>
              {t.settings.deleteCancel}
            </button>
            <button type="button" disabled={pending} onClick={deleteAccount} className={cn(pill, "bg-[color-mix(in_srgb,var(--danger)_8%,transparent)] text-danger")}>
              {pending ? t.settings.deletingAccount : t.settings.deleteConfirm}
            </button>
          </div>
        </div>
      )}
    </SettingsCard>
  );
}
