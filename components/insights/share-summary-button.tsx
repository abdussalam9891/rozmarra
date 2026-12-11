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
      // Quiet surface pill: one accent per screen, so WhatsApp green stays on the icon only.
      className="flex h-14 w-full items-center justify-center gap-2 rounded-full bg-surface px-4 text-[15px] font-semibold text-ink outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <WhatsAppIcon className="size-5 text-[#0a7e45] dark:text-[#25d366]" />
      {t.share.button}
    </button>
  );
}
