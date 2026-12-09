"use client";

import { useT } from "@/components/i18n/i18n-provider";
import { WhatsAppIcon } from "@/components/icons/whatsapp-icon";
import { whatsAppSummaryUrl } from "@/lib/insights-share";

/**
 * Opens WhatsApp with the month summary (built on the server) plus a link back
 * to this month's Insights on whatever address the app is running at.
 */
export function ShareSummaryButton({ summary, path }: { summary: string; path: string }) {
  const t = useT();

  function share() {
    window.open(whatsAppSummaryUrl(t, summary, `${window.location.origin}${path}`), "_blank", "noopener");
  }

  return (
    <button
      type="button"
      onClick={share}
      // WhatsApp green, darkened so white text stays readable (contrast ≥ 4.5:1), as on the invite card.
      className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#0a7e45] px-4 text-base font-semibold text-white transition-colors hover:bg-[#086b3a] active:bg-[#086b3a]"
    >
      <WhatsAppIcon className="size-5" />
      {t.share.button}
    </button>
  );
}
