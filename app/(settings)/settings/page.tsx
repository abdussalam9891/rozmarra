import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { BackButton } from "@/components/settings/back-button";
import { SettingsView } from "@/components/settings/settings-view";
import { safeNext } from "@/lib/auth/safe-next";
import { currentMonthIST, isMonthKey, type MonthKey } from "@/lib/dates";
import { getPrefs, getT } from "@/lib/i18n/server";
import { getCurrentContext, getSpaceMembers } from "@/lib/spaces";

export async function generateMetadata(): Promise<Metadata> {
  return { title: `${(await getT()).settings.title} · Rozmarra` };
}

/** Where ← goes when there's no history: the screen Settings was opened from. */
function backTarget(raw: string | string[] | undefined): string {
  const back = safeNext(typeof raw === "string" ? raw : null, "/add");
  return back.startsWith("/settings") || back.startsWith("/start") ? "/add" : back;
}

/** The month shown on that screen (History/Insights ?month=), else this month. */
function monthOf(back: string, current: MonthKey): MonthKey {
  const asked = new URL(back, "http://local").searchParams.get("month");
  return asked && isMonthKey(asked) && asked <= current ? asked : current;
}

/**
 * Settings as its own full page, like an Android sub-screen: top bar with ←,
 * no app header or bottom tabs. The phone's back button returns to where you were.
 */
export default async function SettingsPage({ searchParams }: PageProps<"/settings">) {
  const ctx = await getCurrentContext();
  if (!ctx) redirect("/login");
  if (!ctx.space) redirect("/welcome");

  const [query, members, { theme }, t] = await Promise.all([
    searchParams,
    getSpaceMembers(ctx.space.id),
    getPrefs(),
    getT(),
  ]);
  const back = backTarget(query.back);

  return (
    <div className="flex min-h-dvh flex-col bg-muted">
      <header className="sticky top-0 z-30 border-b border-black/5 bg-muted/95 pt-[env(safe-area-inset-top)] backdrop-blur">
        <div className="mx-auto flex h-14 w-full max-w-md items-center gap-1 px-4">
          <BackButton fallback={back} />
          <h1 className="text-xl font-bold">{t.settings.title}</h1>
        </div>
      </header>

      <main className="mx-auto w-full max-w-md flex-1 px-4 pt-4 pb-[calc(2rem+env(safe-area-inset-bottom))]">
        <SettingsView
          userId={ctx.user.id}
          email={ctx.user.email}
          space={ctx.space}
          spaces={ctx.spaces}
          members={members}
          theme={theme}
          exportMonth={monthOf(back, currentMonthIST())}
        />
      </main>
    </div>
  );
}
