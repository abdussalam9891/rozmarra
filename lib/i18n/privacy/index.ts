// Used only by app/privacy/page.tsx (a Server Component), so this text never reaches the client bundle.
import type { ProviderName } from "@/lib/ai/config";
import type { Lang } from "@/lib/prefs";
import { AI_POINT } from "./ai-point";
import { english } from "./english";
import { hindi } from "./hindi";
import { hinglish, type PrivacyCopy } from "./hinglish";

export type { PrivacyCopy };

export const PRIVACY_COPY: Record<Lang, PrivacyCopy> = { hinglish, english, hindi };

export function getPrivacyCopy(lang: Lang, provider: ProviderName): PrivacyCopy {
  const copy = PRIVACY_COPY[lang];
  const fill = (p: string) => (p === AI_POINT ? copy.aiPoint[provider] : p);
  return { ...copy, sections: copy.sections.map((s) => ({ ...s, points: s.points.map(fill) })) };
}
