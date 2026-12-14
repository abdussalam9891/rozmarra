"use client";

import Link from "next/link";
import { Settings } from "lucide-react";
import { useT } from "@/components/i18n/i18n-provider";
import { markOpenedFromApp } from "@/components/settings/settings-button";

/**
 * The demo header's gear: icon only (named for screen readers), so the home's
 * name and the Login pill fit beside it at 320px. Its Settings holds only the budget.
 */
export function DemoSettingsButton() {
  const t = useT();
  return (
    <Link
      href="/demo/settings"
      onClick={markOpenedFromApp}
      aria-label={t.settings.open}
      className="group flex size-11 shrink-0 items-center justify-center rounded-full bg-sunk text-ink-2 outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <Settings className="size-5" aria-hidden />
    </Link>
  );
}
