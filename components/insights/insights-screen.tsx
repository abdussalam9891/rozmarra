import Link from "next/link";
import { ChevronDown, Info, TriangleAlert } from "lucide-react";
import { CategoryIcon } from "@/components/category-icon";
import { EmptyState } from "@/components/empty-state";
import { BudgetBar } from "@/components/budget/budget-bar";
import { BarRow } from "@/components/insights/bar-row";
import { CompareLine } from "@/components/insights/compare-line";
import { CountUp } from "@/components/insights/count-up";
import { FixedVariableSplit } from "@/components/insights/fixed-variable-split";
import { ShareSummaryButton } from "@/components/insights/share-summary-button";
import { ShowMoreRows } from "@/components/insights/show-more-rows";
import { MonthNav } from "@/components/month-nav";
import { Avatar } from "@/components/settings/settings-ui";
import { statusOf, type BudgetData } from "@/lib/budget";
import { todayIST, type MonthKey } from "@/lib/dates";
import { firstName, historyFromInsightsHref } from "@/lib/history";
import type { Dict } from "@/lib/i18n";
import {
  changeLabel,
  changeWorthAChip,
  comparedWith,
  fixedCategoryRows,
  headlineCategory,
  honestyNotes,
  memberBars,
  monthComparison,
  TOP_BARS,
  variableCategoryBars,
  type MonthInsights,
} from "@/lib/insights";
import { monthSummaryText } from "@/lib/insights-share";
import { formatINR } from "@/lib/money";
import type { AppPaths } from "@/lib/paths";
import { cn } from "@/lib/utils";

/**
 * The whole Insights screen for one month: the total and how it moved, the
 * story, the top categories and any missing prices. The rest waits behind
 * "See all categories" and "More detail". Only draws what it is given: the app
 * renders it on the server with data from Supabase, the demo in the browser
 * from its own store.
 */
export function InsightsScreen({
  t,
  paths,
  data,
  budget = null,
  month,
  currentMonth,
  spaceName,
  myId,
}: {
  t: Dict;
  paths: AppPaths;
  data: MonthInsights;
  /** The month's budget, when the home has one for it. */
  budget?: BudgetData | null;
  month: MonthKey;
  currentMonth: MonthKey;
  spaceName: string;
  myId: string;
}) {
  const isCurrent = month === currentMonth;
  const budgetStatus = budget ? statusOf(budget, todayIST()) : null;
  const change = (c: number | null) => changeLabel(c, t.insights.same);

  const headline = headlineCategory(data.categories);
  const bars = variableCategoryBars(data.categories);
  const fixedRows = fixedCategoryRows(data.categories).map((c) => ({
    id: c.category_id,
    emoji: c.emoji,
    name: c.name,
    value: formatINR(c.total_paise),
    note: `${c.sharePct}% · ${c.prev_total_paise > 0 ? change(c.change) : t.insights.isNew}`,
    sharePct: c.sharePct,
  }));
  const notes = honestyNotes(data);
  const members = memberBars(data.members);
  const items = data.top_items.slice(0, 5);
  const historyHref = isCurrent ? paths.history : `${paths.history}?month=${month}`;


  // Like for like: while the month is going, against the same days of last month.
  const comparison = monthComparison(data.total_paise, data.prev_total_paise);
  const vs = comparedWith(t, month, currentMonth, data.compare_days);
  const compareText =
    comparison &&
    (comparison.direction === "up"
      ? t.insights.moreThan(formatINR(comparison.diffPaise), vs)
      : comparison.direction === "down"
        ? t.insights.lessThan(formatINR(comparison.diffPaise), vs)
        : t.insights.sameAs(vs));

  const categoryRow = (b: (typeof bars)[number], i: number) => (
    <BarRow
      key={b.category_id}
      lead={<CategoryIcon emoji={b.emoji} size={40} />}
      label={b.name}
      value={formatINR(b.total_paise)}
      note={changeWorthAChip(b.change) ? <ChangeChip change={b.change} label={t.insights.vsPrev(changeLabel(b.change) ?? "", vs)} /> : null}
      widthPct={b.widthPct}
      index={i}
      href={historyFromInsightsHref(month, currentMonth, b.category_id, paths.history)}
      linkLabel={`${b.name}: ${formatINR(b.total_paise)}. ${t.insights.seeInHistory}`}
    />
  );

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col">
      <h1 className="sr-only">{t.nav.insights}</h1>

      {/* 1. "‹ December ›", the total, one line on how it moved */}
      <div className="rz-enter flex flex-col px-5">
        <div className="-mx-3 flex items-center">
          <MonthNav
            t={t}
            month={month}
            currentMonth={currentMonth}
            hrefFor={(m) => (m === currentMonth ? paths.insights : `${paths.insights}?month=${m}`)}
          />
          {data.bill_count > 0 && (
            <ShareSummaryButton
              summary={monthSummaryText(t, data, { spaceName, month, isCurrent })}
              path={`${paths.insights}?month=${month}`}
            />
          )}
        </div>
        {data.bill_count > 0 && (
          <>
            <p className="font-display text-[56px] leading-[1.1] tabular-nums">
              <span className="sr-only">{t.insights.monthTotal(isCurrent)}: </span>
              <span className="rupee">₹</span>
              <CountUp paise={data.total_paise} playKey={month} />
            </p>
            {comparison && compareText && (
              <CompareLine
                text={compareText}
                prevText={t.insights.prevTotal(vs, formatINR(data.prev_total_paise))}
                direction={comparison.direction}
              />
            )}
          </>
        )}
      </div>

      {/* 1b. The budget: how much is used, and where it should be today */}
      {budget && budgetStatus && (
        <div className="rz-enter rz-enter-1 px-5 pt-5">
          <BudgetBar t={t} status={budgetStatus} includeFixed={budget.includeFixed} />
        </div>
      )}

      {data.bill_count === 0 ? (
        <EmptyState
          line={isCurrent ? t.insights.emptyCurrent : t.insights.emptyPast}
          href={paths.add}
          action={t.common.addExpense}
        />
      ) : (
        <div className="flex flex-col gap-8 px-5 pt-4 pb-6">
          {/* 2. The one-line story */}
          {headline && (
            <p className="rz-enter rz-enter-1 text-[17px] leading-[1.45] text-ink">
              {t.insights.headlineLead}{" "}
              <em className="font-semibold">{headline.name}</em>{" "}
              {t.insights.headlineTail(headline.pct)}
              <span className="mt-0.5 block text-sm text-ink-2 tabular-nums">
                {formatINR(headline.total)}
                {headline.change !== null && (
                  <> · {t.insights.vsPrev(change(headline.change) ?? "", vs)}</>
                )}
              </span>
            </p>
          )}

          {/* 3. The biggest day-to-day categories; the rest open in place. A bar opens History. */}
          {bars.length > 0 && (
            <section
              id="category-list"
              aria-labelledby="by-category"
              className="rz-enter rz-enter-2 scroll-mt-20"
            >
              <SectionTitle id="by-category">{t.insights.byCategory}</SectionTitle>
              <ul className="overflow-hidden rounded-[18px] bg-surface">
                {bars.slice(0, TOP_BARS).map(categoryRow)}
                {bars.length > TOP_BARS && (
                  <ShowMoreRows showLabel={t.insights.showAll(bars.length)} lessLabel={t.insights.showLess}>
                    {bars.slice(TOP_BARS).map((b, i) => categoryRow(b, i))}
                  </ShowMoreRows>
                )}
              </ul>
            </section>
          )}

          {/* 4. The one thing to act on: prices still missing */}
          {data.price_missing_count > 0 && (
            <div className="flex gap-3 rounded-[18px] bg-[color-mix(in_srgb,var(--up)_10%,transparent)] p-4 text-sm">
              <TriangleAlert className="size-5 shrink-0 text-up-ink" aria-hidden />
              <p>
                <span className="font-semibold text-up-ink">
                  {t.insights.priceMissing(data.price_missing_count)}
                </span>{" "}
                {t.insights.notCounted}{" "}
                <Link href={historyHref} className="font-semibold text-ink underline underline-offset-4">
                  {t.insights.addInHistory}
                </Link>
              </p>
            </div>
          )}

          {/* 5. Everything else, closed until asked for. <details> opens without JS. */}
          <details className="group/more rounded-[18px] bg-surface">
            <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 rounded-[18px] px-4 text-base font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
              {t.insights.moreDetail}
              <ChevronDown className="size-5 text-ink-2 transition-transform group-open/more:rotate-180" aria-hidden />
            </summary>
            <div className="flex flex-col gap-8 px-3 pt-2 pb-5">
              {/* Fixed vs variable: one whole split into two parts */}
              <div className="rounded-[18px] bg-paper p-4">
                {data.total_paise > 0 && (
                  <div className="flex h-2.5 gap-1" aria-hidden>
                    {data.fixed_paise > 0 && (
                      <div className="rz-bar rounded-full bg-ink" style={{ flexGrow: data.fixed_paise }} />
                    )}
                    {data.variable_paise > 0 && (
                      <div
                        className="rz-bar rounded-full bg-brand-ink"
                        style={{ flexGrow: data.variable_paise, "--i": 1 } as React.CSSProperties}
                      />
                    )}
                  </div>
                )}
                <FixedVariableSplit
                  fixed={{
                    label: t.insights.fixed,
                    value: formatINR(data.fixed_paise),
                    hint: t.insights.fixedHint,
                  }}
                  variable={{
                    label: t.insights.variable,
                    value: formatINR(data.variable_paise),
                    hint: t.insights.variableHint,
                  }}
                  fixedRows={fixedRows}
                  variableHref={bars.length > 0 ? "#category-list" : null}
                  breakdownLabel={t.insights.fixedBreakdown}
                />
              </div>

              {/* Top repeated items, numbered */}
              {items.length > 0 && (
                <section aria-labelledby="top-items">
                  <SectionTitle id="top-items">{t.insights.topItems}</SectionTitle>
                  <ol className="overflow-hidden rounded-[18px] bg-paper">
                    {items.map((i, n) => (
                      <li key={i.item_id} className="group/row flex min-h-16 items-center gap-3 pl-4">
                        <span className="w-7 shrink-0 text-base font-medium text-ink-3 tabular-nums" aria-hidden>
                          {String(n + 1).padStart(2, "0")}
                        </span>
                        <span className="flex min-h-16 min-w-0 flex-1 items-center gap-3 border-t border-line py-2.5 pr-4 group-first/row:border-t-0">
                          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                            <span className="truncate text-base font-medium">{i.name}</span>
                            <span className="text-sm text-ink-2">{t.insights.times(i.times)}</span>
                          </span>
                          {i.total_paise > 0 && (
                            <span className="shrink-0 text-base tabular-nums">{formatINR(i.total_paise)}</span>
                          )}
                        </span>
                      </li>
                    ))}
                  </ol>
                </section>
              )}

              {/* Per member */}
              {members.length > 1 && (
                <section aria-labelledby="members">
                  <SectionTitle id="members">{t.insights.byMember}</SectionTitle>
                  <ul className="overflow-hidden rounded-[18px] bg-paper">
                    {members.map((m, i) => {
                      const name = firstName(m.display_name, t.common.someone);
                      return (
                        <BarRow
                          key={m.user_id}
                          lead={<Avatar name={name} />}
                          label={
                            m.user_id === myId ? (
                              <>
                                {name} <span className="text-ink-2">{t.common.you}</span>
                              </>
                            ) : (
                              name
                            )
                          }
                          value={formatINR(m.total_paise)}
                          note={t.common.entries(m.bill_count)}
                          widthPct={m.widthPct}
                          index={i}
                        />
                      );
                    })}
                  </ul>
                </section>
              )}

              {/* Legend and data-honesty footnotes */}
              <section aria-labelledby="honesty" className="flex gap-2 px-1 text-xs text-ink-2">
                <h2 id="honesty" className="sr-only">
                  {t.insights.honestyAria}
                </h2>
                <Info className="mt-px size-4 shrink-0" aria-hidden />
                <div className="flex flex-col gap-1">
                  <p>{t.insights.vsLegend(vs)}</p>
                  {notes.itemised && <p>{t.insights.itemised(notes.itemised.name, notes.itemised.pct)}</p>}
                  <p>{t.insights.other(notes.otherPct)}</p>
                  {notes.otherHint && <p className="text-ink">{t.insights.otherTip}</p>}
                </div>
              </section>
            </div>
          </details>
        </div>
      )}
    </main>
  );
}

/** "↑32%" on a category bar, only when the change is big enough to matter. */
function ChangeChip({ change, label }: { change: number; label: string }) {
  return (
    <span
      aria-label={label}
      className={cn(
        "rounded-full px-2 py-0.5 text-xs font-semibold",
        change > 0
          ? "bg-[color-mix(in_srgb,var(--up)_10%,transparent)] text-up-ink"
          : "bg-[color-mix(in_srgb,var(--down)_10%,transparent)] text-down-ink",
      )}
    >
      {changeLabel(change)}
    </span>
  );
}

/** Section eyebrow above a list group. */
function SectionTitle({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <h2 id={id} className="eyebrow px-1 pb-3">
      {children}
    </h2>
  );
}
