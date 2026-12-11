"use client";

import { useLang, useT } from "@/components/i18n/i18n-provider";
import { WhatsAppIcon } from "@/components/icons/whatsapp-icon";
import { whatsAppInviteUrl } from "@/lib/invite";

/** "Add your family": one line, a WhatsApp invite, and Later. Either button closes it. */
export function FamilyCard({
  spaceName,
  inviteCode,
  onClose,
}: {
  spaceName: string;
  inviteCode: string;
  onClose: () => void;
}) {
  const t = useT();
  const lang = useLang();

  function share() {
    window.open(whatsAppInviteUrl(spaceName, inviteCode, window.location.origin, lang), "_blank", "noopener");
    onClose();
  }

  return (
    <section
      aria-labelledby="family-card"
      className="rz-enter relative z-20 mx-5 mt-2 flex flex-col gap-3 rounded-[20px] bg-surface p-4"
    >
      <p id="family-card" className="text-[15px] font-semibold">
        {t.add.familyCard}
      </p>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={share}
          className="flex h-12 flex-1 items-center justify-center gap-2 rounded-full bg-ink text-[15px] font-semibold text-paper outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
        >
          <WhatsAppIcon className="size-[18px]" />
          {t.settings.whatsapp}
        </button>
        <button
          type="button"
          onClick={onClose}
          className="h-12 shrink-0 rounded-full px-4 text-[13px] font-medium text-ink-2 outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {t.pwa.later}
        </button>
      </div>
    </section>
  );
}
