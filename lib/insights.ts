/**
 * Types and pure helpers for the Insights screen. All sums come from the
 * get_month_insights() SQL function; this file only ranks, picks and
 * computes percentages of numbers that are already aggregated.
 */
import { monthTitle, shiftMonth, type MonthKey } from "@/lib/dates";
import { displayName, type Dict } from "@/lib/i18n";
import { percentChange } from "@/lib/money";

export type InsightCategory = {
  category_id: string;
  name: string;
  emoji: string;
  is_fixed: boolean;
  is_other: boolean;
  sort_order: number;
  total_paise: number;
  prev_total_paise: number;
  itemised_paise: number;
  bill_count: number;
};

export type InsightItem = {
  item_id: string;
  name: string;
  emoji: string;
  image_url: string | null;
  times: number;
  qty: number;
  total_paise: number;
};

export type InsightMember = {
  user_id: string;
  display_name: string;
  total_paise: number;
  bill_count: number;
};

export type MonthInsights = {
  month: string;
  total_paise: number;
  /**
   * Last month's total over the days compared (`compare_days`), like the
   * categories' prev_total_paise: the same days while this month is still going.
   */
  prev_total_paise: number;
  /** Days of last month compared (Dec 13 → 13); null = the whole month. */
  compare_days: number | null;
  fixed_paise: number;
  variable_paise: number;
  bill_count: number;
  price_missing_count: number;
  categories: InsightCategory[];
  top_items: InsightItem[];
  members: InsightMember[];
};

/** Built-in category and item names in the user's language. */
export function localiseInsights(t: Dict, raw: MonthInsights): MonthInsights {
  return {
    ...raw,
    categories: raw.categories.map((c) => ({ ...c, name: displayName(t, c.name) })),
    // numeric qty comes back as a JSON number; normalise defensively.
    top_items: raw.top_items.map((i) => ({ ...i, name: displayName(t, i.name), qty: Number(i.qty) })),
  };
}

/** Whole-number share, e.g. 68 for 68%. 0 when the whole is 0. */
export function percentOf(part: number, whole: number): number {
  if (whole <= 0) return 0;
  return Math.round((part * 100) / whole);
}

export type CategoryBar = InsightCategory & {
  /** ↑18 → 18, ↓5 → -5; null = nothing last month to compare with. */
  change: number | null;
  /** Bar length relative to the biggest bar, 0–100. */
  widthPct: number;
};

/** Variable categories with spending this month, biggest first, as bars. */
export function variableCategoryBars(categories: InsightCategory[]): CategoryBar[] {
  const rows = categories
    .filter((c) => !c.is_fixed && c.total_paise > 0)
    .sort((a, b) => b.total_paise - a.total_paise || a.sort_order - b.sort_order);
  const max = rows[0]?.total_paise ?? 0;
  return rows.map((c) => ({
    ...c,
    change: percentChange(c.total_paise, c.prev_total_paise),
    // Never thinner than a visible sliver, so tiny amounts still show a mark.
    widthPct: max > 0 ? Math.max(2, Math.round((c.total_paise * 100) / max)) : 0,
  }));
}

export type FixedRow = InsightCategory & {
  /** ↑18 → 18, ↓5 → -5; null = nothing last month to compare with. */
  change: number | null;
  /** Share of the month's fixed total, 0–100 (also the bar length). */
  sharePct: number;
};

/** Fixed categories (rent, bills, fees) with spending this month, biggest first. */
export function fixedCategoryRows(categories: InsightCategory[]): FixedRow[] {
  const rows = categories
    .filter((c) => c.is_fixed && c.total_paise > 0)
    .sort((a, b) => b.total_paise - a.total_paise || a.sort_order - b.sort_order);
  const fixedTotal = rows.reduce((sum, c) => sum + c.total_paise, 0);
  return rows.map((c) => ({
    ...c,
    change: percentChange(c.total_paise, c.prev_total_paise),
    sharePct: percentOf(c.total_paise, fixedTotal),
  }));
}

/**
 * The headline: the biggest day-to-day category, and its share of day-to-day
 * spending (fixed costs like rent are expected, so they don't make a useful
 * "sabse zyada", nor a useful base). null when there is no day-to-day spending.
 */
export function headlineCategory(
  categories: InsightCategory[],
): { name: string; emoji: string; total: number; pct: number; change: number | null } | null {
  const bars = variableCategoryBars(categories);
  const pick = bars[0];
  if (!pick) return null;
  const variable = bars.reduce((sum, c) => sum + c.total_paise, 0);
  return {
    name: shortCategoryName(pick.name),
    emoji: pick.emoji,
    total: pick.total_paise,
    pct: percentOf(pick.total_paise, variable),
    change: percentChange(pick.total_paise, pick.prev_total_paise),
  };
}

/** "Ration / Groceries" → "Ration", "Bills (Bijli, Phone, Net)" → "Bills". For sentences. */
export function shortCategoryName(name: string): string {
  return name.split(/\s*[/(]\s*/)[0].trim() || name;
}

/** "↑18%" / "↓5%" / `same` (e.g. "utna hi") / null (no comparison possible). */
export function changeLabel(change: number | null, same = "utna hi"): string | null {
  if (change === null) return null;
  if (change === 0) return same;
  return change > 0 ? `↑${change}%` : `↓${Math.abs(change)}%`;
}

export type HonestyNotes = {
  /** How much of the biggest variable category is itemised, e.g. { name: "Ration", pct: 68 }. */
  itemised: { name: string; pct: number } | null;
  /** Share of the month in "Other". */
  otherPct: number;
  /** Show the "pick a real category" hint. */
  otherHint: boolean;
};

export const OTHER_HINT_THRESHOLD = 10;

export function honestyNotes(data: Pick<MonthInsights, "categories" | "total_paise">): HonestyNotes {
  const top = variableCategoryBars(data.categories)[0];
  const otherPaise = data.categories
    .filter((c) => c.is_other)
    .reduce((sum, c) => sum + c.total_paise, 0);
  const otherPct = percentOf(otherPaise, data.total_paise);
  return {
    itemised: top
      ? { name: shortCategoryName(top.name), pct: percentOf(top.itemised_paise, top.total_paise) }
      : null,
    otherPct,
    otherHint: otherPct > OTHER_HINT_THRESHOLD,
  };
}

/** Member bars, biggest first (SQL already orders them), with relative widths. */
export function memberBars(members: InsightMember[]): (InsightMember & { widthPct: number })[] {
  const max = Math.max(0, ...members.map((m) => m.total_paise));
  return members.map((m) => ({
    ...m,
    widthPct: max > 0 && m.total_paise > 0 ? Math.max(2, Math.round((m.total_paise * 100) / max)) : 0,
  }));
}

/** How many category bars Insights shows before "See all categories". */
export const TOP_BARS = 4;

/** A category's change vs last month earns a chip only from this size up, either way. */
export const CHIP_CHANGE_PCT = 25;

export function changeWorthAChip(change: number | null): change is number {
  return change !== null && Math.abs(change) >= CHIP_CHANGE_PCT;
}

/** This month vs last: which way and by how much. null when last month had nothing to compare with. */
export function monthComparison(
  totalPaise: number,
  prevTotalPaise: number,
): { direction: "up" | "down" | "same"; diffPaise: number } | null {
  if (prevTotalPaise <= 0) return null;
  const diff = totalPaise - prevTotalPaise;
  return { direction: diff > 0 ? "up" : diff < 0 ? "down" : "same", diffPaise: Math.abs(diff) };
}

/**
 * What `month` is compared with, in words: "November", or while the month is
 * still going "November ke pehle 13 din". The year shows only when it differs from `relativeTo`'s.
 */
export function comparedWith(
  t: Pick<Dict, "dates" | "insights">,
  month: MonthKey,
  relativeTo: MonthKey,
  compareDays: number | null | undefined,
): string {
  const name = monthTitle(shiftMonth(month, -1), relativeTo, t.dates);
  // `== null`: before the same-days migration the SQL had no compare_days, and compared whole months.
  return compareDays == null ? name : t.insights.firstDays(name, compareDays);
}
