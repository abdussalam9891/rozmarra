/**
 * Types and pure helpers for the History screen. The data comes from the
 * space_history() SQL function (see supabase/migrations/*_history_feed.sql).
 */
import type { PaymentMode, Unit } from "@/lib/bill-draft";
import type { ISODate, MonthKey } from "@/lib/dates";
import { displayName, type Dict } from "@/lib/i18n";
import { OTHER_CATEGORY } from "@/lib/other";

export type HistoryItem = {
  item_id: string;
  name: string;
  emoji: string;
  image_url: string | null;
  qty: number;
  unit: Unit;
  price_paise: number | null;
};

export type HistoryBill = {
  id: string;
  spent_on: ISODate;
  created_at: string;
  /** null = price missing */
  total_paise: number | null;
  payment_mode: PaymentMode;
  note: string | null;
  category_id: string;
  category_name: string;
  category_emoji: string;
  /** In the built-in "Other" category, in any language (set by localiseFeed). */
  is_other?: boolean;
  added_by: string | null;
  added_by_name: string | null;
  can_edit: boolean;
  items: HistoryItem[];
};

export type HistoryDay = {
  day: ISODate;
  total_paise: number;
  bill_count: number;
  price_missing_count: number;
  bills: HistoryBill[];
};

export type HistoryFeed = {
  month_total_paise: number;
  categories: { id: string; name: string; emoji: string }[];
  days: HistoryDay[];
};

export type HistoryFilters = {
  month: MonthKey;
  member: string | null;
  category: string | null;
};

/** How many of today's bills the Add screen lists. */
export const TODAY_ENTRIES = 3;

/** "Asha Khan" → "Asha". Unknown adder (account deleted) → `fallback` ("Koi" / "Someone"). */
export function firstName(name: string | null | undefined, fallback = "Koi"): string {
  const first = name?.trim().split(/\s+/)[0];
  return first || fallback;
}

/** A bill without items is named by its note ("Jio recharge"), if it has one. */
export function titledByNote(bill: Pick<HistoryBill, "note"> & { items: unknown[] }): boolean {
  return Boolean(bill.note?.trim() && bill.items.length === 0);
}

/**
 * Row title: what was bought. The first items when the bill is itemised
 * ("Milk, Bread +2"), else the note ("Petrol"), else the category name.
 */
export function billTitle(
  bill: Pick<HistoryBill, "category_name" | "note"> & { items: Pick<HistoryItem, "name">[] },
): string {
  if (titledByNote(bill)) return bill.note!.trim();
  const names = bill.items.map((i) => i.name);
  if (names.length === 0) return bill.category_name;
  const shown = names.slice(0, 2).join(", ");
  return names.length > 2 ? `${shown} +${names.length - 2}` : shown;
}

/** Edit screen of a bill. `focusAmount` opens it with the cursor in the amount. */
export function editBillHref(
  billId: string,
  backHref: string,
  focusAmount = false,
  path = "/history",
): string {
  const params = new URLSearchParams({ back: backHref });
  if (focusAmount) params.set("focus", "amount");
  return `${path}/${billId}/edit?${params}`;
}

/** Built-in category and item names in the user's language. */
export function localiseFeed(t: Dict, feed: HistoryFeed): HistoryFeed {
  const name = (n: string) => displayName(t, n);
  return {
    ...feed,
    categories: feed.categories.map((c) => ({ ...c, name: name(c.name) })),
    days: feed.days.map((d) => ({
      ...d,
      bills: d.bills.map((b) => ({
        ...b,
        category_name: name(b.category_name),
        is_other: b.category_name === OTHER_CATEGORY,
        items: b.items.map((i) => ({ ...i, name: name(i.name) })),
      })),
    })),
  };
}

/** History URL for a month and filters. Omits defaults so links stay short. */
/**
 * A category bar in Insights opens History on that category and month, with a
 * "from=insights" so History can say where you are ("Groceries · December · ₹8,400").
 */
export function historyFromInsightsHref(
  month: MonthKey,
  currentMonth: MonthKey,
  category: string,
  path = "/history",
): string {
  const href = historyHref({ month, member: null, category }, currentMonth, {}, path);
  return `${href}${href.includes("?") ? "&" : "?"}from=insights`;
}

export function historyHref(
  filters: HistoryFilters,
  currentMonth: MonthKey,
  patch: Partial<HistoryFilters> = {},
  path = "/history",
): string {
  const f = { ...filters, ...patch };
  const params = new URLSearchParams();
  if (f.month !== currentMonth) params.set("month", f.month);
  if (f.member) params.set("member", f.member);
  if (f.category) params.set("category", f.category);
  const qs = params.toString();
  return qs ? `${path}?${qs}` : path;
}
