"use client";

import { useMemo } from "react";
import Link from "next/link";
import { LogIn } from "lucide-react";
import { useParams, useSearchParams } from "next/navigation";
import { AddBillForm } from "@/components/add/add-bill-form";
import { AddBudget } from "@/components/budget/add-budget";
import { BudgetSettings } from "@/components/budget/budget-settings";
import { EmptyState } from "@/components/empty-state";
import { EditBillScreen } from "@/components/history/edit-bill-screen";
import { HistoryScreen, HistorySearchScreen } from "@/components/history/history-screen";
import { useT } from "@/components/i18n/i18n-provider";
import { InsightsScreen } from "@/components/insights/insights-screen";
import { BackButton } from "@/components/settings/back-button";
import { SettingsCard } from "@/components/settings/settings-ui";
import { toAddScreenData } from "@/lib/add-screen";
import { safeNext } from "@/lib/auth/safe-next";
import { toBudgetData } from "@/lib/budget";
import { currentMonthIST, monthFromQuery, todayIST } from "@/lib/dates";
import { DEMO_SPACE_ID, DEMO_SPACE_NAME } from "@/lib/demo/generate";
import {
  dayTotal,
  findBill,
  itemLastPrices,
  monthBudget,
  monthInsights,
  spaceCategories,
  spaceHistory,
  spaceItems,
  spaceSearch,
} from "@/lib/demo/queries";
import type { DemoDb } from "@/lib/demo/types";
import { billTitle, localiseFeed, TODAY_ENTRIES } from "@/lib/history";
import { parseHistoryQuery } from "@/lib/history-query";
import { errText, storedNamesMatching, type Dict } from "@/lib/i18n";
import { localiseInsights } from "@/lib/insights";
import { DEMO_PATHS } from "@/lib/paths";
import { useDemoDb, useDemoStore } from "./demo-provider";

// The demo's versions of the pages in app/(app): read the in-memory data, then
// draw the very same screens.

function useAddData(db: DemoDb, t: Dict) {
  return useMemo(
    () =>
      toAddScreenData(t, {
        categories: spaceCategories(db, todayIST()),
        items: spaceItems(db),
        prices: itemLastPrices(db),
      }),
    [db, t],
  );
}

export function DemoAdd() {
  const db = useDemoDb();
  const t = useT();
  const data = useAddData(db, t);
  const todayEntries = useMemo(() => {
    const feed = spaceHistory(db, { month: currentMonthIST(), member: null, category: null });
    const bills = localiseFeed(t, feed).days.find((d) => d.day === todayIST())?.bills ?? [];
    return bills.slice(0, TODAY_ENTRIES).map((b) => ({
      id: b.id,
      title: billTitle(b),
      emoji: b.category_emoji,
      totalPaise: b.total_paise,
    }));
  }, [db, t]);
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col">
      <h1 className="sr-only">{t.add.quickLabel}</h1>
      <AddBudget spaceId={DEMO_SPACE_ID} data={toBudgetData(monthBudget(db, currentMonthIST()))} />
      <AddBillForm
        data={data}
        spaceId={DEMO_SPACE_ID}
        todayPaise={dayTotal(db, todayIST())}
        todayEntries={todayEntries}
      />
    </main>
  );
}

export function DemoEdit() {
  const db = useDemoDb();
  const t = useT();
  const data = useAddData(db, t);
  const { id } = useParams<{ id: string }>();
  const query = useSearchParams();
  const back = safeNext(query.get("back"), DEMO_PATHS.history);
  const bill = findBill(db, id);

  if (!bill) {
    return (
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col">
        <EmptyState line={t.add.notFound} href={DEMO_PATHS.history} action={t.add.seeHistory} />
      </main>
    );
  }
  return (
    <EditBillScreen
      t={t}
      bill={bill}
      data={data}
      spaceId={DEMO_SPACE_ID}
      back={back}
      today={todayIST()}
      focusAmount={query.get("focus") === "amount"}
    />
  );
}

export function DemoHistory() {
  const db = useDemoDb();
  const t = useT();
  const query = useSearchParams();
  const currentMonth = currentMonthIST();
  const { filters, q, fromInsights } = parseHistoryQuery((key) => query.get(key), db.members, currentMonth);
  const common = { t, paths: DEMO_PATHS, today: todayIST() };

  if (q) {
    const results = localiseFeed(t, spaceSearch(db, q, storedNamesMatching(q)));
    return <HistorySearchScreen {...common} feed={results} q={q} family={db.members.length > 1} />;
  }
  return (
    <HistoryScreen
      {...common}
      feed={localiseFeed(t, spaceHistory(db, filters))}
      filters={filters}
      currentMonth={currentMonth}
      members={db.members}
      myId={db.myId}
      fromInsights={fromInsights}
    />
  );
}

export function DemoInsights() {
  const db = useDemoDb();
  const t = useT();
  const currentMonth = currentMonthIST();
  const month = monthFromQuery(useSearchParams().get("month"), currentMonth);
  return (
    <InsightsScreen
      t={t}
      paths={DEMO_PATHS}
      data={localiseInsights(t, monthInsights(db, month))}
      budget={toBudgetData(monthBudget(db, month))}
      month={month}
      currentMonth={currentMonth}
      spaceName={DEMO_SPACE_NAME}
      myId={db.myId}
    />
  );
}

/**
 * The demo's Settings: only the budget (the visitor is the home's owner), and
 * a way to log in for the rest. Like the app's, its own page with a ← top bar.
 */
export function DemoSettings() {
  const db = useDemoDb();
  const store = useDemoStore();
  const t = useT();
  const budget = toBudgetData(monthBudget(db, currentMonthIST()));

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-30 bg-background/90 pt-[env(safe-area-inset-top)] backdrop-blur-md">
        <div className="mx-auto flex h-16 w-full max-w-md items-center gap-2 px-5">
          <BackButton fallback={DEMO_PATHS.add} />
          <h1 className="rz-title text-[28px]">{t.settings.title}</h1>
        </div>
      </header>

      <main className="rz-enter mx-auto flex w-full max-w-md flex-1 flex-col gap-8 px-5 pt-3 pb-[calc(2rem+env(safe-area-inset-bottom))]">
        <BudgetSettings
          data={budget}
          canEdit
          save={async (input) => {
            const res = store.setBudget(input);
            return res.ok ? { ok: true } : { ok: false, error: errText(t, res.code) };
          }}
        />
        <SettingsCard>
          <div className="flex items-center gap-3 px-4 py-3">
            <p className="min-w-0 flex-1 text-base text-ink-2">{t.budget.demoMore}</p>
            <Link
              href="/login"
              className="group -mr-1 inline-flex h-12 shrink-0 items-center rounded-full px-1 text-base font-semibold text-paper outline-none"
            >
              <span className="inline-flex h-11 items-center gap-1.5 rounded-full bg-ink pr-4 pl-3.5 group-focus-visible:ring-2 group-focus-visible:ring-ring group-focus-visible:ring-offset-2 group-focus-visible:ring-offset-background">
                <LogIn className="size-[18px]" aria-hidden />
                {t.login.login}
              </span>
            </Link>
          </div>
        </SettingsCard>
      </main>
    </div>
  );
}
