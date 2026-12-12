"use client";

import { useMemo } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { AddBillForm } from "@/components/add/add-bill-form";
import { EmptyState } from "@/components/empty-state";
import { EditBillScreen } from "@/components/history/edit-bill-screen";
import { HistoryScreen, HistorySearchScreen } from "@/components/history/history-screen";
import { useT } from "@/components/i18n/i18n-provider";
import { InsightsScreen } from "@/components/insights/insights-screen";
import { toAddScreenData } from "@/lib/add-screen";
import { safeNext } from "@/lib/auth/safe-next";
import { currentMonthIST, monthFromQuery, todayIST } from "@/lib/dates";
import { DEMO_SPACE_ID, DEMO_SPACE_NAME } from "@/lib/demo/generate";
import {
  dayTotal,
  findBill,
  itemLastPrices,
  monthInsights,
  spaceCategories,
  spaceHistory,
  spaceItems,
  spaceSearch,
} from "@/lib/demo/queries";
import type { DemoDb } from "@/lib/demo/types";
import { billTitle, localiseFeed, TODAY_ENTRIES } from "@/lib/history";
import { parseHistoryQuery } from "@/lib/history-query";
import { storedNamesMatching, type Dict } from "@/lib/i18n";
import { localiseInsights } from "@/lib/insights";
import { DEMO_PATHS } from "@/lib/paths";
import { useDemoDb } from "./demo-provider";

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
      month={month}
      currentMonth={currentMonth}
      spaceName={DEMO_SPACE_NAME}
      myId={db.myId}
    />
  );
}
