"use client";

import { Copy } from "lucide-react";
import { toast } from "sonner";
import { useLang, useT } from "@/components/i18n/i18n-provider";
import { WhatsAppIcon } from "@/components/icons/whatsapp-icon";
import { whatsAppInviteUrl } from "@/lib/invite";
import { cn } from "@/lib/utils";

const pill =
  "flex h-12 items-center justify-center gap-2 rounded-full text-[15px] font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface";

/** The invite code as big letter tiles, with Copy and a WhatsApp share. */
export function InviteCard({ spaceName, code }: { spaceName: string; code: string }) {
  const t = useT();
  const lang = useLang();

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      toast.success(t.settings.copied);
    } catch {
      // Clipboard can be blocked (e.g. old WebViews); the code is on screen anyway.
      toast.error(t.settings.copyFailed);
    }
  }

  function share() {
    window.open(whatsAppInviteUrl(spaceName, code, window.location.origin, lang), "_blank", "noopener");
  }

  return (
    <div className="flex flex-col gap-4 rounded-[20px] bg-surface p-4">
      <p className="text-[13px] text-ink-2">{t.settings.inviteLabel}</p>

      {/* Big monospace letters in one --sunk well, easy to read out on a call. */}
      <p
        className="flex h-[72px] items-center justify-center gap-[0.35em] rounded-[14px] bg-sunk font-mono text-[32px] font-semibold text-ink select-all"
        aria-label={t.settings.inviteAria(code.split("").join(" "))}
      >
        {code.split("").map((ch, i) => (
          <span key={i} aria-hidden>
            {ch}
          </span>
        ))}
      </p>

      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={copy} className={cn(pill, "bg-sunk text-ink")}>
          <Copy className="size-[18px]" aria-hidden />
          {t.settings.copy}
        </button>
        <button type="button" onClick={share} className={cn(pill, "bg-ink text-paper")}>
          <WhatsAppIcon className="size-[18px]" />
          {t.settings.whatsapp}
        </button>
      </div>
    </div>
  );
}
