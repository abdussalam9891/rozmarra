// Used only by app/privacy/page.tsx (a Server Component), so this text never reaches the client bundle.
import type { Lang } from "@/lib/prefs";
import { english } from "./english";
import { hindi } from "./hindi";
import { hinglish, type PrivacyCopy } from "./hinglish";

export type { PrivacyCopy };

export const PRIVACY_COPY: Record<Lang, PrivacyCopy> = { hinglish, english, hindi };

export function getPrivacyCopy(lang: Lang): PrivacyCopy {
  return PRIVACY_COPY[lang];
}
