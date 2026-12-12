/**
 * The month summary sent to WhatsApp from Insights. Plain text with WhatsApp's
 * *bold*; every number comes from get_month_insights() (already aggregated in
 * SQL), this only picks, orders and words them.
 */
import type { MonthKey } from "@/lib/dates";
import { monthLabel } from "@/lib/dates";
import type { Dict } from "@/lib/i18n";
import { changeLabel, comparedWith, percentOf, shortCategoryName, type MonthInsights } from "@/lib/insights";
import { formatINR, percentChange } from "@/lib/money";

/** How many categories and items to list before "…and N more". */
export const SHARE_MAX_CATEGORIES = 8;
export const SHARE_MAX_ITEMS = 5;

export function monthSummaryText(
  t: Dict,
  data: MonthInsights,
  { spaceName, month, isCurrent }: { spaceName: string; month: MonthKey; isCurrent: boolean },
): string {
  const blocks: string[][] = [];
  const pct = (paise: number) => percentOf(paise, data.total_paise);

  // Heading and the month's total.
  const head = [t.share.title(spaceName, `${monthLabel(month, t.dates)}${isCurrent ? ` ${t.share.soFar}` : ""}`)];
  head.push("", t.share.total(formatINR(data.total_paise)));
  const totalChange = changeLabel(percentChange(data.total_paise, data.prev_total_paise), t.insights.same);
  if (data.prev_total_paise > 0 && totalChange) {
    // Like for like: while the month is going, the same days of last month.
    head.push(t.share.vsPrev(totalChange, formatINR(data.prev_total_paise), comparedWith(t, month, month, data.compare_days)));
  }
  head.push(t.share.entries(data.bill_count));
  blocks.push(head);

  // Fixed vs day-to-day.
  blocks.push([
    `${t.share.fixed(formatINR(data.fixed_paise))} (${pct(data.fixed_paise)}%)`,
    `${t.share.variable(formatINR(data.variable_paise))} (${pct(data.variable_paise)}%)`,
  ]);

  // Every category with spending, biggest first.
  const cats = data.categories
    .filter((c) => c.total_paise > 0)
    .sort((a, b) => b.total_paise - a.total_paise || a.sort_order - b.sort_order);
  if (cats.length > 0) {
    const lines = cats.slice(0, SHARE_MAX_CATEGORIES).map((c) => {
      const change =
        c.prev_total_paise > 0
          ? changeLabel(percentChange(c.total_paise, c.prev_total_paise), t.insights.same)
          : t.insights.isNew;
      return `${c.emoji} ${shortCategoryName(c.name)}: ${formatINR(c.total_paise)} (${pct(c.total_paise)}%) · ${change}`;
    });
    if (cats.length > SHARE_MAX_CATEGORIES) lines.push(t.share.more(cats.length - SHARE_MAX_CATEGORIES));
    blocks.push([t.share.byCategory, ...lines]);
  }

  // Most bought items.
  const items = data.top_items.slice(0, SHARE_MAX_ITEMS);
  if (items.length > 0) {
    blocks.push([
      t.share.topItems,
      ...items.map(
        (i) =>
          `${i.emoji} ${i.name}: ${t.insights.times(i.times)}${i.total_paise > 0 ? ` · ${formatINR(i.total_paise)}` : ""}`,
      ),
    ]);
  }

  // Per member, only when more than one person logs.
  if (data.members.length > 1) {
    blocks.push([
      t.share.byMember,
      ...data.members.map(
        (m) => `👤 ${m.display_name.trim() || t.common.someone}: ${formatINR(m.total_paise)} (${t.common.entries(m.bill_count)})`,
      ),
    ]);
  }

  if (data.price_missing_count > 0) blocks.push([t.share.priceMissing(data.price_missing_count)]);

  return blocks.map((b) => b.join("\n")).join("\n\n");
}

/** wa.me share link: the summary plus a link back to this month's Insights. */
export function whatsAppSummaryUrl(t: Dict, summary: string, insightsUrl: string): string {
  return `https://wa.me/?text=${encodeURIComponent(`${summary}\n\n${t.share.open(insightsUrl)}`)}`;
}
