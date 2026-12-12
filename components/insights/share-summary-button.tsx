"use client";

import { useT } from "@/components/i18n/i18n-provider";
import { WhatsAppIcon } from "@/components/icons/whatsapp-icon";
import { headerIconButton } from "@/components/month-nav";
import { whatsAppSummaryUrl } from "@/lib/insights-share";

/**
 * A round button in the header that opens WhatsApp with the month summary
 * (built on the server) plus a link back to this month's Insights on whatever
 * address the app is running at.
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
      aria-label={t.share.button}
      title={t.share.button}
      className={`${headerIconButton} ml-auto active:bg-sunk`}
    >
      {/* WhatsApp green stays on the icon only. */}
      <WhatsAppIcon className="size-[22px] text-[#0a7e45] dark:text-[#25d366]" />
    </button>
  );
}
