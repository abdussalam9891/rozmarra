import type { Metadata } from "next";
import Link from "next/link";
import { BackButton } from "@/components/settings/back-button";
import { namedProvider } from "@/lib/ai/config";
import { getContactEmail } from "@/lib/env";
import { getDict } from "@/lib/i18n";
import { getPrivacyCopy } from "@/lib/i18n/privacy";
import { getPrefs } from "@/lib/i18n/server";
import { LANGS, LANG_NAMES, LANG_TAGS, isLang, type Lang } from "@/lib/prefs";
import { OPENED_PRIVACY_KEY } from "@/lib/privacy";

export const metadata: Metadata = { title: "Privacy · Rozmarra" };

/**
 * Public privacy page (works signed out). Language follows the phone's choice;
 * ?lang=english gives a fixed link, e.g. for Google's sign-in review.
 * Keep the text true to the code: update it when what we store changes.
 */
export default async function PrivacyPage({ searchParams }: PageProps<"/privacy">) {
  const [params, prefs] = await Promise.all([searchParams, getPrefs()]);
  const lang: Lang = isLang(params.lang) ? params.lang : prefs.lang;
  const title = getDict(lang).privacy.title;
  const t = getPrivacyCopy(lang, namedProvider());
  const email = getContactEmail();

  return (
    <div lang={LANG_TAGS[lang]} className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-30 bg-background/90 pt-[env(safe-area-inset-top)] backdrop-blur-md">
        <div className="mx-auto flex h-16 w-full max-w-md items-center gap-2 px-5">
          {/* /login sends signed-in people on to the app. */}
          <BackButton fallback="/login" openedKey={OPENED_PRIVACY_KEY} />
          <h1 className="font-display text-[28px]">{title}</h1>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-8 px-5 pt-3 pb-[calc(2rem+env(safe-area-inset-bottom))]">
        <div className="flex flex-col gap-2">
          <p className="text-[17px]">{t.intro}</p>
          <p className="text-[13px] text-ink-2">{t.updated}</p>
          <nav aria-label="Language" className="flex flex-wrap gap-x-5">
            {LANGS.filter((l) => l !== lang).map((l) => (
              <Link
                key={l}
                href={`/privacy?lang=${l}`}
                lang={LANG_TAGS[l]}
                replace
                prefetch={false}
                className="flex h-12 items-center rounded-full text-[15px] font-medium underline underline-offset-4 outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {LANG_NAMES[l]}
              </Link>
            ))}
          </nav>
        </div>

        {t.sections.map((section) => (
          <section key={section.title} className="flex flex-col gap-3">
            <h2 className="text-[17px] font-semibold">{section.title}</h2>
            <ul className="flex list-disc flex-col gap-2 pl-5 text-[15px] text-ink-2 marker:text-ink-3">
              {section.points.map((point) => (
                <li key={point}>{point}</li>
              ))}
            </ul>
          </section>
        ))}

        <section className="flex flex-col gap-1">
          <h2 className="text-[17px] font-semibold">{t.contactTitle}</h2>
          <p className="text-[15px] text-ink-2">{email ? t.contactBefore : t.contactFallback}</p>
          {email && (
            <a
              href={`mailto:${email}`}
              className="flex min-h-12 items-center self-start text-[15px] font-medium break-all underline underline-offset-4"
            >
              {email}
            </a>
          )}
          <p className="pt-2 text-[13px] text-ink-2">{t.changes}</p>
        </section>
      </main>
    </div>
  );
}
