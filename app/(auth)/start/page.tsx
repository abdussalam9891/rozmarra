import type { Metadata } from "next";
import { LogoMark } from "@/components/logo-mark";
import { StartForm } from "@/components/prefs/start-form";
import { safeNext } from "@/lib/auth/safe-next";
import { getPrefs } from "@/lib/i18n/server";

export const metadata: Metadata = { title: "Rozmarra" };

/** First launch on a phone: choose the language (also reachable signed out). */
export default async function StartPage({ searchParams }: PageProps<"/start">) {
  const params = await searchParams;
  const next = safeNext(typeof params.next === "string" ? params.next : null);
  const { lang } = await getPrefs();

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-10 px-5 pt-[calc(3.5rem+env(safe-area-inset-top))] pb-[calc(2rem+env(safe-area-inset-bottom))]">
      <header className="rz-enter flex flex-col gap-6">
        <LogoMark size={64} />
        <h1 className="font-display text-[40px] leading-[1.05]">Rozmarra</h1>
      </header>
      <StartForm next={next} initialLang={lang} />
    </main>
  );
}
