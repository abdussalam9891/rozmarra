import type { Metadata } from "next";
import { StartForm } from "@/components/prefs/start-form";
import { safeNext } from "@/lib/auth/safe-next";
import { getPrefs } from "@/lib/i18n/server";

export const metadata: Metadata = { title: "Rozmarra" };

/** First launch on a phone: choose language and colour (also reachable signed out). */
export default async function StartPage({ searchParams }: PageProps<"/start">) {
  const params = await searchParams;
  const next = safeNext(typeof params.next === "string" ? params.next : null);
  const { lang, theme } = await getPrefs();

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-8 px-5 py-10">
      <header className="text-center">
        <h1 className="text-3xl font-bold tracking-tight text-primary">Rozmarra</h1>
      </header>
      <StartForm next={next} initialLang={lang} initialTheme={theme} />
    </main>
  );
}
