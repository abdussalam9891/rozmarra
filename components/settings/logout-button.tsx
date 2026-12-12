"use client";

import { useTransition } from "react";
import { LogOut } from "lucide-react";
import { useT } from "@/components/i18n/i18n-provider";
import { clearForLogout } from "@/components/pwa/clear-offline-data";
import { signOutAction } from "@/lib/actions/spaces";
import { cn } from "@/lib/utils";
import { rowClass } from "./settings-ui";

/**
 * Logout that really logs out on a shared phone: this person's reminders,
 * saved pages and per-home flags go first (their queued bills stay, and only
 * sync for them), then the server deletes the reminder row and ends the session.
 */
export function LogoutButton() {
  const t = useT();
  const [pending, start] = useTransition();

  return (
    <button
      type="button"
      disabled={pending}
      onClick={() =>
        start(async () => {
          const endpoint = await clearForLogout();
          await signOutAction(endpoint);
        })
      }
      className={cn(rowClass, "justify-center font-semibold text-danger")}
    >
      <LogOut className="size-5" aria-hidden />
      {t.settings.logout}
    </button>
  );
}
