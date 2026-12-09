import type { Metadata } from "next";
import Link from "next/link";
import { Info, TriangleAlert } from "lucide-react";
import { redirect } from "next/navigation";
import { CategoryIcon, categoryTone } from "@/components/category-icon";
import { BarRow } from "@/components/insights/bar-row";
import { CountUp } from "@/components/insights/count-up";
import { FixedVariableSplit } from "@/components/insights/fixed-variable-split";
import { ShareSummaryButton } from "@/components/insights/share-summary-button";
import { MonthSwitcher } from "@/components/month-switcher";
import { Avatar } from "@/components/settings/settings-ui";
import { currentMonthIST, isMonthKey, monthTitle, type MonthKey } from "@/lib/dates";
import { firstName } from "@/lib/history";
import {
  changeLabel,
  fixedCategoryRows,
  headlineCategory,
  honestyNotes,
  memberBars,
  variableCategoryBars,
} from "@/lib/insights";
import { getT } from "@/lib/i18n/server";
import { getMonthInsights } from "@/lib/insights-data";
import { monthSummaryText } from "@/lib/insights-share";
import { formatINR, percentChange } from "@/lib/money";
import { getCurrentContext } from "@/lib/spaces";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Insights · Rozmarra" };

const hrefFor = (current: MonthKey) => (m: MonthKey) =>
  m === current ? "/insights" : `/insights?month=${m}`;

export default async function InsightsPage({
  searchParams,
}: PageProps<"/insights">) {
  const ctx = await getCurrentContext();
  if (!ctx) redirect("/login");
  if (!ctx.space) redirect("/welcome");

  const query = await searchParams;
  const currentMonth = currentMonthIST();
  const asked = typeof query.month === "string" ? query.month : null;
  const month =
    asked && isMonthKey(asked) && asked <= currentMonth ? asked : currentMonth;

  const [data, t] = await Promise.all([
    getMonthInsights(ctx.space.id, month),
    getT(),
  ]);
  const isCurrent = month === currentMonth;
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
  const historyHref = isCurrent ? "/history" : `/history?month=${month}`;

  const totalPct = percentChange(data.total_paise, data.prev_total_paise);
  const totalChange = change(totalPct);
  const headlinePct =
    headline && data.total_paise > 0 ? Math.round((headline.total * 100) / data.total_paise) : null;

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col">
      <h1 className="sr-only">Insights</h1>
      <MonthSwitcher
        month={month}
        currentMonth={currentMonth}
        hrefFor={hrefFor(currentMonth)}
        className="rz-enter mx-5 mt-1"
      />

      {data.bill_count === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
          <p className="text-4xl" aria-hidden>
            📊
          </p>
          <p className="text-base">
            {isCurrent ? t.insights.emptyCurrent : t.insights.emptyPast}
          </p>
          <Link
            href="/add"
            className="inline-flex h-12 items-center rounded-full bg-ink px-6 text-[15px] font-semibold text-paper"
          >
            {t.common.addExpense}
          </Link>
        </div>
      ) : (
        <div className="flex flex-col gap-8 px-5 pt-6 pb-6">
          {/* 1. Hero: the month's total, how it moved, the one-line story, the split */}
          <section aria-labelledby="totals" className="rz-enter rz-enter-1 flex flex-col">
            <h2 id="totals" className="eyebrow">
              <span aria-hidden>{monthTitle(month, currentMonth)}</span>
              <span className="sr-only">{t.insights.monthTotal(isCurrent)}</span>
            </h2>
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2">
              <p className="font-display text-[56px] tabular-nums">
                <span className="rupee">₹</span>
                <CountUp paise={data.total_paise} playKey={month} />
              </p>
              {data.prev_total_paise > 0 && totalChange && (
                <span
                  className={cn(
                    "rounded-full px-2.5 py-1 text-[13px] font-semibold tabular-nums",
                    totalPct === null || totalPct === 0
                      ? "bg-sunk text-ink-2"
                      : totalPct > 0
                        ? "bg-[color-mix(in_srgb,var(--up)_10%,transparent)] text-up-ink"
                        : "bg-[color-mix(in_srgb,var(--down)_10%,transparent)] text-down-ink",
                  )}
                >
                  {t.insights.vsLastMonth(totalChange)}
                </span>
              )}
            </div>
            {data.prev_total_paise > 0 && (
              <p className="mt-1.5 text-[13px] text-ink-2 tabular-nums">
                {t.insights.prevMonth(formatINR(data.prev_total_paise))}
              </p>
            )}

            {headline && headlinePct !== null && (
              <p className="mt-5 text-[17px] leading-[1.45] text-ink">
                {t.insights.headlineLead}{" "}
                <em className="font-display text-[1.2em] italic">{headline.name}</em>{" "}
                {t.insights.headlineTail(headlinePct)}
                <span className="mt-0.5 block text-[13px] text-ink-2 tabular-nums">
                  {formatINR(headline.total)}
                  {headline.change !== null && (
                    <> · {t.insights.vsLastMonth(change(headline.change) ?? "")}</>
                  )}
                </span>
              </p>
            )}

            {/* Fixed vs variable: one whole split into two parts */}
            <div className="mt-6 rounded-[20px] bg-surface p-4">
              {data.total_paise > 0 && (
                <div className="flex h-2.5 gap-1" aria-hidden>
                  {data.fixed_paise > 0 && (
                    <div className="rz-bar rounded-full bg-ink" style={{ flexGrow: data.fixed_paise }} />
                  )}
                  {data.variable_paise > 0 && (
                    <div
                      className="rz-bar rounded-full bg-brand"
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
          </section>

          {/* 2. Variable spending by category */}
          {bars.length > 0 && (
            <section
              id="category-list"
              aria-labelledby="by-category"
              className="rz-enter rz-enter-2 scroll-mt-20"
            >
              <SectionTitle id="by-category">{t.insights.byCategory}</SectionTitle>
              <ul className="overflow-hidden rounded-[18px] bg-surface">
                {bars.map((b, i) => (
                  <BarRow
                    key={b.category_id}
                    lead={<CategoryIcon emoji={b.emoji} size={40} />}
                    label={b.name}
                    value={formatINR(b.total_paise)}
                    note={b.change === null ? t.insights.isNew : change(b.change)}
                    widthPct={b.widthPct}
                    color={categoryTone(b.emoji)}
                    index={i}
                  />
                ))}
              </ul>
              <p className="px-1 pt-2 text-xs text-ink-2">{t.insights.vsLegend}</p>
            </section>
          )}

          {/* 3. Top repeated items, numbered */}
          {items.length > 0 && (
            <section aria-labelledby="top-items" className="rz-enter rz-enter-3">
              <SectionTitle id="top-items">{t.insights.topItems}</SectionTitle>
              <ol className="overflow-hidden rounded-[18px] bg-surface">
                {items.map((i, n) => (
                  <li key={i.item_id} className="group/row flex min-h-16 items-center gap-3 pl-4">
                    <span
                      className="font-display w-7 shrink-0 text-[20px] text-ink-3 tabular-nums"
                      aria-hidden
                    >
                      {String(n + 1).padStart(2, "0")}
                    </span>
                    <span className="flex min-h-16 min-w-0 flex-1 items-center gap-3 border-t border-line py-2.5 pr-4 group-first/row:border-t-0">
                      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                        <span className="truncate text-[15px] font-medium">{i.name}</span>
                        <span className="text-[13px] text-ink-2">{t.insights.times(i.times)}</span>
                      </span>
                      {i.total_paise > 0 && (
                        <span className="shrink-0 text-[15px] tabular-nums">
                          {formatINR(i.total_paise)}
                        </span>
                      )}
                    </span>
                  </li>
                ))}
              </ol>
            </section>
          )}

          {/* 4. Per member */}
          {members.length > 1 && (
            <section aria-labelledby="members" className="rz-enter rz-enter-4">
              <SectionTitle id="members">{t.insights.byMember}</SectionTitle>
              <ul className="overflow-hidden rounded-[18px] bg-surface">
                {members.map((m, i) => {
                  const name = firstName(m.display_name, t.common.someone);
                  return (
                    <BarRow
                      key={m.user_id}
                      lead={<Avatar name={name} />}
                      label={
                        m.user_id === ctx.user.id ? (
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

          {/* 5. Data honesty: quiet footnotes, except the actionable "price missing" */}
          <section aria-labelledby="honesty" className="flex flex-col gap-3">
            <h2 id="honesty" className="sr-only">
              {t.insights.honestyAria}
            </h2>
            {data.price_missing_count > 0 && (
              <div className="flex gap-3 rounded-[18px] bg-[color-mix(in_srgb,var(--up)_10%,transparent)] p-4 text-[13px]">
                <TriangleAlert className="size-5 shrink-0 text-up-ink" aria-hidden />
                <p>
                  <span className="font-semibold text-up-ink">
                    {t.insights.priceMissing(data.price_missing_count)}
                  </span>{" "}
                  {t.insights.notCounted}{" "}
                  <Link
                    href={historyHref}
                    className="font-semibold text-ink underline underline-offset-4"
                  >
                    {t.insights.addInHistory}
                  </Link>
                </p>
              </div>
            )}
            <div className="flex gap-2 px-1 text-xs text-ink-2">
              <Info className="mt-px size-4 shrink-0" aria-hidden />
              <div className="flex flex-col gap-1">
                {notes.itemised && (
                  <p>{t.insights.itemised(notes.itemised.name, notes.itemised.pct)}</p>
                )}
                <p>{t.insights.other(notes.otherPct)}</p>
                {notes.otherHint && <p className="text-ink">{t.insights.otherTip}</p>}
              </div>
            </div>
          </section>

          {/* 6. Send the month's summary to the family group */}
          <ShareSummaryButton
            summary={monthSummaryText(t, data, { spaceName: ctx.space.name, month, isCurrent })}
            path={`/insights?month=${month}`}
          />
        </div>
      )}
    </main>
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
