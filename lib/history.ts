/**
 * Types and pure helpers for the History screen. The data comes from the
 * space_history() SQL function (see supabase/migrations/*_history_feed.sql).
 */
import type { PaymentMode, Unit } from "@/lib/bill-draft";
import type { ISODate, MonthKey } from "@/lib/dates";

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

/** "Asha Khan" → "Asha". Unknown adder (account deleted) → `fallback` ("Koi" / "Someone"). */
export function firstName(name: string | null | undefined, fallback = "Koi"): string {
  const first = name?.trim().split(/\s+/)[0];
  return first || fallback;
}

/**
 * Row title: the first items when the bill is itemised ("Milk, Bread +2"),
 * otherwise the category name.
 */
export function billTitle(bill: Pick<HistoryBill, "items" | "category_name">): string {
  const names = bill.items.map((i) => i.name);
  if (names.length === 0) return bill.category_name;
  const shown = names.slice(0, 2).join(", ");
  return names.length > 2 ? `${shown} +${names.length - 2}` : shown;
}

/** Edit screen of a bill. `focusAmount` opens it with the cursor in the amount. */
export function editBillHref(billId: string, backHref: string, focusAmount = false): string {
  const params = new URLSearchParams({ back: backHref });
  if (focusAmount) params.set("focus", "amount");
  return `/history/${billId}/edit?${params}`;
}

/** /history URL for a month and filters. Omits defaults so links stay short. */
export function historyHref(
  filters: HistoryFilters,
  currentMonth: MonthKey,
  patch: Partial<HistoryFilters> = {},
): string {
  const f = { ...filters, ...patch };
  const params = new URLSearchParams();
  if (f.month !== currentMonth) params.set("month", f.month);
  if (f.member) params.set("member", f.member);
  if (f.category) params.set("category", f.category);
  const qs = params.toString();
  return qs ? `/history?${qs}` : "/history";
}
