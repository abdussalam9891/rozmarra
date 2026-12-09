"use client";

import Link, { useLinkStatus } from "next/link";
import { cn } from "@/lib/utils";
import { usePathname, useSearchParams } from "next/navigation";
import { Settings } from "lucide-react";
import { useT } from "@/components/i18n/i18n-provider";

/** Set when Settings is opened from the gear, so its ← can safely go back in history. */
export const OPENED_FROM_APP_KEY = "rz-settings-from-app";

function markOpenedFromApp() {
  try {
    sessionStorage.setItem(OPENED_FROM_APP_KEY, "1");
  } catch {
    // storage blocked: ← will use its fallback link
  }
}

/**
 * Header gear → /settings. Carries the current screen (?back=) so Settings can
 * return there and export the month being looked at.
 */
export function SettingsButton() {
  const t = useT();
  const pathname = usePathname();
  const query = useSearchParams().toString();
  const here = query ? `${pathname}?${query}` : pathname;

  return (
    <Link
      href={`/settings?back=${encodeURIComponent(here)}`}
      onClick={markOpenedFromApp}
      className={gearClass}
    >
      <GearContent label={t.settings.open} />
    </Link>
  );
}

/** Same look, for the moment before the URL is known (Suspense fallback). */
export function SettingsButtonFallback() {
  const t = useT();
  return (
    <Link
      href="/settings"
      onClick={markOpenedFromApp}
      className={gearClass}
    >
      <GearContent label={t.settings.open} />
    </Link>
  );
}

const gearClass =
  "inline-flex h-12 items-center gap-1.5 rounded-lg px-3 text-sm font-medium transition-all hover:bg-muted active:scale-95 active:bg-muted";

/** The gear spins from the tap until Settings opens, so the tap is felt. */
function GearContent({ label }: { label: string }) {
  const { pending } = useLinkStatus();
  return (
    <>
      <Settings className={cn("size-5", pending && "animate-spin text-primary")} aria-hidden />
      {label}
    </>
  );
}
