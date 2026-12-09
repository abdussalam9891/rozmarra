import { getDict } from "@/lib/i18n";
import { DEFAULT_LANG, type Lang } from "@/lib/prefs";

/** WhatsApp "share" link with a ready-to-send invite message in the sender's language. */
export function whatsAppInviteUrl(
  spaceName: string,
  code: string,
  origin: string,
  lang: Lang = DEFAULT_LANG,
): string {
  const text = getDict(lang).invite.whatsapp(spaceName, `${origin}/login`, code);
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}
