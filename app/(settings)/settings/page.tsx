import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { BackButton } from "@/components/settings/back-button";
import { SettingsView } from "@/components/settings/settings-view";
import { safeNext } from "@/lib/auth/safe-next";
import { getBudget, getMyBudgetAlerts } from "@/lib/budget-data";
import { currentMonthIST, isMonthKey, type MonthKey } from "@/lib/dates";
import { getPrefs, getT } from "@/lib/i18n/server";
import { getRecurringBills, getRecurringCategories } from "@/lib/recurring-data";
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

  const [query, members, t, { theme }, recurring, recurringCategories, budget, budgetAlerts] = await Promise.all([
    searchParams,
    getSpaceMembers(ctx.space.id),
    getT(),
    getPrefs(),
    getRecurringBills(ctx.space.id, ctx.user.id, ctx.space.role === "owner"),
    getRecurringCategories(ctx.space.id),
    getBudget(ctx.space.id, currentMonthIST()),
    getMyBudgetAlerts(ctx.space.id, ctx.user.id),
  ]);
  const back = backTarget(query.back);

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-30 bg-background/90 pt-[env(safe-area-inset-top)] backdrop-blur-md">
        <div className="mx-auto flex h-16 w-full max-w-md items-center gap-2 px-5">
          <BackButton fallback={back} />
          <h1 className="rz-title text-[28px]">{t.settings.title}</h1>
        </div>
      </header>

      <main className="mx-auto w-full max-w-md flex-1 px-5 pt-3 pb-[calc(2rem+env(safe-area-inset-bottom))]">
        <SettingsView
          userId={ctx.user.id}
          email={ctx.user.email}
          space={ctx.space}
          spaces={ctx.spaces}
          members={members}
          exportMonth={monthOf(back, currentMonthIST())}
          recurring={recurring}
          recurringCategories={recurringCategories}
          theme={theme}
          budget={budget}
          budgetAlerts={budgetAlerts}
        />
      </main>
    </div>
  );
}
