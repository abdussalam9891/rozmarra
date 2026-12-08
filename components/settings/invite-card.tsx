"use client";

import { Copy } from "lucide-react";
import { toast } from "sonner";
import { useLang, useT } from "@/components/i18n/i18n-provider";
import { WhatsAppIcon } from "@/components/icons/whatsapp-icon";
import { Button } from "@/components/ui/button";
import { whatsAppInviteUrl } from "@/lib/invite";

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
    <div className="flex flex-col gap-4 rounded-2xl bg-gradient-to-br from-primary/15 via-primary/[0.07] to-background p-4 ring-1 ring-primary/15">
      <p className="text-sm font-medium text-foreground/80">{t.settings.inviteLabel}</p>

      <p
        className="flex justify-center gap-1.5 select-all"
        aria-label={t.settings.inviteAria(code.split("").join(" "))}
      >
        {code.split("").map((ch, i) => (
          <span
            key={i}
            aria-hidden
            className="flex h-12 max-w-11 flex-1 items-center justify-center rounded-xl bg-background font-mono text-2xl font-bold text-foreground shadow-sm ring-1 ring-black/5"
          >
            {ch}
          </span>
        ))}
      </p>

      <div className="grid grid-cols-2 gap-2">
        <Button
          type="button"
          variant="outline"
          onClick={copy}
          className="h-12 gap-2 rounded-xl border-black/10 bg-background text-base font-semibold shadow-sm"
        >
          <Copy className="size-5" aria-hidden />
          {t.settings.copy}
        </Button>
        <Button
          type="button"
          onClick={share}
          // WhatsApp green, darkened so white text stays readable (contrast ≥ 4.5:1).
          className="h-12 gap-2 rounded-xl bg-[#0a7e45] text-base font-semibold text-white shadow-sm hover:bg-[#086b3a]"
        >
          <WhatsAppIcon className="size-5" />
          {t.settings.whatsapp}
        </Button>
      </div>
    </div>
  );
}
