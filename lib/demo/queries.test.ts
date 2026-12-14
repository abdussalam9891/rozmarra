import { describe, expect, it } from "vitest";
import type { HistoryFeed, HistoryFilters } from "@/lib/history";
import type { InsightItem, MonthInsights } from "@/lib/insights";
import fixture from "./__fixtures__/sql-results.json";
import { itemLastPrices, monthBudget, monthInsights, spaceCategories, spaceHistory, spaceItems, spaceSearch } from "./queries";
import type { DemoDb } from "./types";

// Real output of the SQL functions (npm run demo:fixture). The input data is
// stored next to it, so changing the sample data doesn't break these.
const db = fixture.db as DemoDb;

/** Postgres and JavaScript write the same instant differently. */
function sameInstants(feed: HistoryFeed): HistoryFeed {
  return {
    ...feed,
    days: feed.days.map((d) => ({
      ...d,
      bills: d.bills.map((b) => ({ ...b, created_at: new Date(b.created_at).toISOString() })),
    })),
  };
}

/** SQL leaves the order of complete ties open. */
const settleTies = (items: InsightItem[]) =>
  [...items].sort((a, b) => b.times - a.times || b.total_paise - a.total_paise || a.item_id.localeCompare(b.item_id));

describe("demo queries match the SQL", () => {
  it("space_categories: same order", () => {
    expect(spaceCategories(db, fixture.today).map((c) => c.id)).toEqual(fixture.categories);
  });

  it("space_items: same order", () => {
    expect(spaceItems(db).map((i) => i.id)).toEqual(fixture.items);
  });

  it("item_last_price: same unit prices", () => {
    const sorted = (rows: ReturnType<typeof itemLastPrices>) =>
      [...rows].sort((a, b) => `${a.item_id}${a.unit}`.localeCompare(`${b.item_id}${b.unit}`));
    expect(sorted(itemLastPrices(db))).toEqual(sorted(fixture.prices));
    expect(fixture.prices.length).toBeGreaterThan(20);
  });

  it.each(fixture.insights.map((sql) => [sql.month, sql as MonthInsights] as const))(
    "get_month_insights: %s",
    (month, sql) => {
      const ours = monthInsights(db, month, fixture.today);
      expect({ ...ours, top_items: settleTies(ours.top_items) }).toEqual({
        ...sql,
        top_items: settleTies(sql.top_items),
      });
      expect(sql.fixed_paise).toBeGreaterThan(0);
      expect(sql.variable_paise).toBeGreaterThan(0);
    },
  );

  it.each(fixture.budgets.map((sql) => [sql.month, sql] as const))("get_budget: %s", (month, sql) => {
    expect(monthBudget(db, month)).toEqual(sql);
  });

  it("get_budget fixture covers a budget, an older one, none, and a full last month", () => {
    expect(fixture.budgets.map((b) => b.amount_paise)).toEqual([2_000_000, 900_000, null]);
    expect(fixture.budgets[0].prev_full).toBe(true);
  });

  it.each(fixture.histories.map((h) => [JSON.stringify(h.filters), h] as const))("space_history: %s", (_, h) => {
    const ours = spaceHistory(db, h.filters as HistoryFilters);
    expect(sameInstants(ours)).toEqual(sameInstants(h.feed as HistoryFeed));
  });

  it.each(fixture.searches.map((s) => [s.q, s] as const))("space_search: %s", (_, s) => {
    expect(sameInstants(spaceSearch(db, s.q, s.names))).toEqual(sameInstants(s.feed as HistoryFeed));
  });
});
