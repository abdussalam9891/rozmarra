/**
 * The read side of the demo: the app's SQL functions, redone over in-memory
 * rows. The app itself never uses these (its aggregates stay in Postgres).
 *
 * Keep each one in step with the SQL function it names. queries.test.ts
 * compares them with what Postgres really returns for the same data.
 */
import type { CategoryRow, ItemRow, LastPriceRow } from "@/lib/add-screen";
import type { EditableBill } from "@/lib/bill-data";
import { addDays, compareWindow, monthRange, shiftMonth, todayIST, type ISODate, type MonthKey } from "@/lib/dates";
import type { RawBudget } from "@/lib/budget";
import type { HistoryBill, HistoryDay, HistoryFeed, HistoryFilters } from "@/lib/history";
import type { InsightCategory, InsightItem, InsightMember, MonthInsights } from "@/lib/insights";
import { sumPaise } from "@/lib/money";
import type { DemoBill, DemoDb } from "./types";

const live = (db: DemoDb) => db.bills.filter((b) => !b.deleted);
const total = (bills: DemoBill[]) => sumPaise(bills.map((b) => b.total_paise));
const time = (b: DemoBill) => Date.parse(b.created_at);
const byText = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

function inMonth(bills: DemoBill[], month: MonthKey): DemoBill[] {
  const { start, endExclusive } = monthRange(month);
  return bills.filter((b) => b.spent_on >= start && b.spent_on < endExclusive);
}

function countBy<T>(list: T[], key: (x: T) => string): Map<string, number> {
  const counts = new Map<string, number>();
  for (const x of list) counts.set(key(x), (counts.get(key(x)) ?? 0) + 1);
  return counts;
}

/** space_categories(): most used in the last 90 days first, then the default order. */
export function spaceCategories(db: DemoDb, today: ISODate): CategoryRow[] {
  const from = addDays(today, -90);
  const used = countBy(live(db).filter((b) => b.spent_on >= from), (b) => b.category_id);
  const uses = (c: { id: string }) => used.get(c.id) ?? 0;
  return [...db.categories].sort(
    (a, b) => uses(b) - uses(a) || a.sort_order - b.sort_order || byText(a.name, b.name),
  );
}

/** space_items(): most bought first, then starter order. */
export function spaceItems(db: DemoDb): ItemRow[] {
  const used = countBy(live(db).flatMap((b) => b.items), (i) => i.item_id);
  const uses = (i: { id: string }) => used.get(i.id) ?? 0;
  return [...db.items].sort(
    (a, b) => uses(b) - uses(a) || a.sort_order - b.sort_order || byText(a.name, b.name),
  );
}

/** item_last_price: the latest known price of ONE unit, per item and unit. */
export function itemLastPrices(db: DemoDb): LastPriceRow[] {
  const newestFirst = live(db).sort((a, b) => byText(b.spent_on, a.spent_on) || time(b) - time(a));
  const latest = new Map<string, LastPriceRow>();
  for (const { items } of newestFirst) {
    for (const { item_id, unit, qty, price_paise } of items) {
      const key = `${item_id}:${unit}`;
      if (price_paise === null || latest.has(key)) continue;
      latest.set(key, { item_id, unit, unit_price_paise: unitPrice(price_paise, qty) });
    }
  }
  return [...latest.values()];
}

/** round(price / qty) as Postgres numeric does it: exact, halves up. qty has at most 2 decimals. */
function unitPrice(paise: number, qty: number): number {
  const hundredths = Math.round(qty * 100);
  const double = paise * 200;
  return Math.floor((double + hundredths) / (2 * hundredths));
}

/** Spending on one day, for "Aaj ka total". */
export function dayTotal(db: DemoDb, day: ISODate): number {
  return total(live(db).filter((b) => b.spent_on === day));
}

/** One live bill for the edit screen, or null. */
export function findBill(db: DemoDb, id: string): EditableBill | null {
  return live(db).find((b) => b.id === id) ?? null;
}

/** get_month_insights() */
export function monthInsights(db: DemoDb, month: MonthKey, today: ISODate = todayIST()): MonthInsights {
  const bills = live(db);
  const current = inMonth(bills, month);
  // Like for like: the same days of last month while this month is still going.
  const window = compareWindow(month, today);
  const previous = bills.filter((b) => b.spent_on >= window.start && b.spent_on < window.endExclusive);

  const categories: InsightCategory[] = db.categories
    .map((c) => {
      const mine = current.filter((b) => b.category_id === c.id);
      return {
        category_id: c.id,
        name: c.name,
        emoji: c.emoji,
        is_fixed: c.is_fixed,
        is_other: c.name === "Other",
        sort_order: c.sort_order,
        total_paise: total(mine),
        prev_total_paise: total(previous.filter((b) => b.category_id === c.id)),
        itemised_paise: total(mine.filter((b) => b.items.length > 0)),
        bill_count: mine.length,
      };
    })
    .filter((c) => c.total_paise > 0 || c.prev_total_paise > 0 || c.bill_count > 0)
    .sort((a, b) => b.total_paise - a.total_paise || a.sort_order - b.sort_order);

  const lines = current.flatMap((b) => b.items);
  const top_items: InsightItem[] = db.items
    .flatMap((i) => {
      const mine = lines.filter((l) => l.item_id === i.id);
      if (mine.length === 0) return [];
      return {
        item_id: i.id,
        name: i.name,
        emoji: i.emoji,
        image_url: i.image_url,
        times: mine.length,
        // Summed in hundredths: 0.1 + 0.2 must be 0.3, as in numeric(10,2).
        qty: mine.reduce((sum, l) => sum + Math.round(l.qty * 100), 0) / 100,
        total_paise: sumPaise(mine.map((l) => l.price_paise)),
      };
    })
    .sort((a, b) => b.times - a.times || b.total_paise - a.total_paise)
    .slice(0, 10);

  const members: InsightMember[] = db.members
    .map((m) => {
      const mine = current.filter((b) => b.added_by === m.userId);
      return {
        user_id: m.userId,
        display_name: m.displayName,
        total_paise: total(mine),
        bill_count: mine.length,
      };
    })
    .sort((a, b) => b.total_paise - a.total_paise || byText(a.display_name, b.display_name));

  return {
    month,
    total_paise: total(current),
    compare_days: window.days,
    prev_total_paise: total(previous),
    fixed_paise: sumPaise(categories.filter((c) => c.is_fixed).map((c) => c.total_paise)),
    variable_paise: sumPaise(categories.filter((c) => !c.is_fixed).map((c) => c.total_paise)),
    bill_count: current.length,
    price_missing_count: current.filter((b) => b.total_paise === null).length,
    categories,
    top_items,
    members,
  };
}

/** Bills as History shows them, grouped by day, newest first. */
function groupByDay(db: DemoDb, bills: DemoBill[]): HistoryDay[] {
  const categories = new Map(db.categories.map((c) => [c.id, c]));
  const items = new Map(db.items.map((i) => [i.id, i]));
  const me = db.members.find((m) => m.userId === db.myId);

  const toRow = (b: DemoBill): HistoryBill => ({
    id: b.id,
    spent_on: b.spent_on,
    created_at: b.created_at,
    total_paise: b.total_paise,
    payment_mode: b.payment_mode,
    note: b.note,
    category_id: b.category_id,
    category_name: categories.get(b.category_id)?.name ?? "",
    category_emoji: categories.get(b.category_id)?.emoji ?? "",
    added_by: b.added_by,
    added_by_name: db.members.find((m) => m.userId === b.added_by)?.displayName ?? null,
    can_edit: b.added_by === db.myId || me?.role === "owner",
    items: b.items.map((l) => ({
      item_id: l.item_id,
      name: items.get(l.item_id)?.name ?? "",
      emoji: items.get(l.item_id)?.emoji ?? "",
      image_url: items.get(l.item_id)?.image_url ?? null,
      qty: l.qty,
      unit: l.unit,
      price_paise: l.price_paise,
    })),
  });

  const days = [...new Set(bills.map((b) => b.spent_on))].sort((a, b) => byText(b, a));
  return days.map((day) => {
    const mine = bills.filter((b) => b.spent_on === day).sort((a, b) => time(b) - time(a));
    return {
      day,
      total_paise: total(mine),
      bill_count: mine.length,
      price_missing_count: mine.filter((b) => b.total_paise === null).length,
      bills: mine.map(toRow),
    };
  });
}

/** space_history() */
export function spaceHistory(db: DemoDb, { month, member, category }: HistoryFilters): HistoryFeed {
  const monthBills = inMonth(live(db), month);
  const shown = monthBills.filter(
    (b) => (!member || b.added_by === member) && (!category || b.category_id === category),
  );
  return {
    month_total_paise: total(shown),
    // Every category used this month, whatever the filters, for the chips.
    categories: db.categories
      .filter((c) => monthBills.some((b) => b.category_id === c.id))
      .sort((a, b) => a.sort_order - b.sort_order || byText(a.name, b.name))
      .map(({ id, name, emoji }) => ({ id, name, emoji })),
    days: groupByDay(db, shown),
  };
}

/** space_search(): note, category or item contains `query`, or is a built-in called one of `names`. */
export function spaceSearch(db: DemoDb, query: string, names: string[]): HistoryFeed {
  const q = query.slice(0, 60).trim().toLowerCase();
  const matches = (text: string | null) => text !== null && text.toLowerCase().includes(q);
  const categories = new Map(db.categories.map((c) => [c.id, c.name]));
  const items = new Map(db.items.map((i) => [i.id, i]));

  const hits =
    q.length < 2
      ? []
      : live(db)
          .filter((b) => {
            const category = categories.get(b.category_id) ?? "";
            return (
              matches(b.note) ||
              matches(category) ||
              names.includes(category) ||
              b.items.some(({ item_id }) => {
                const item = items.get(item_id);
                return item && (matches(item.name) || (item.is_global && names.includes(item.name)));
              })
            );
          })
          .sort((a, b) => byText(b.spent_on, a.spent_on) || time(b) - time(a))
          .slice(0, 100);

  return { month_total_paise: total(hits), categories: [], days: groupByDay(db, hits) };
}

/**
 * get_budget(): the month's budget (the latest one starting on or before it)
 * and its spending, plus last month's for the suggestion. The demo home has no
 * creation date, so "a full last month" goes by its first bill.
 */
export function monthBudget(db: DemoDb, month: MonthKey): RawBudget {
  const budget = (db.budgets ?? [])
    .filter((b) => b.effective_from <= month)
    .sort((a, b) => byText(b.effective_from, a.effective_from))[0];
  const fixed = new Set(db.categories.filter((c) => c.is_fixed).map((c) => c.id));
  const prev = shiftMonth(month, -1);
  const bills = live(db);
  const cur = inMonth(bills, month);
  const last = inMonth(bills, prev);
  const variable = (list: DemoBill[]) => total(list.filter((b) => !fixed.has(b.category_id)));
  const first = bills.reduce<string | null>((min, b) => (min === null || b.spent_on < min ? b.spent_on : min), null);

  return {
    month,
    amount_paise: budget?.amount_paise ?? null,
    include_fixed: budget?.include_fixed ?? false,
    effective_from: budget?.effective_from ?? null,
    spent_variable_paise: variable(cur),
    spent_all_paise: total(cur),
    prev_variable_paise: variable(last),
    prev_all_paise: total(last),
    prev_full: first !== null && first <= `${prev}-01`,
  };
}
