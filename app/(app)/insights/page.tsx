import type { Metadata } from "next";
import Link from "next/link";
import { Info, TriangleAlert } from "lucide-react";
import { redirect } from "next/navigation";
import { ItemVisual } from "@/components/add/item-visual";
import { BarRow } from "@/components/insights/bar-row";
import { ShareSummaryButton } from "@/components/insights/share-summary-button";
import { MonthSwitcher } from "@/components/month-switcher";
import {
  Avatar,
  SectionLabel,
  SettingsCard,
} from "@/components/settings/settings-ui";
import { currentMonthIST, isMonthKey, type MonthKey } from "@/lib/dates";
import { firstName } from "@/lib/history";
import {
  changeLabel,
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
  const notes = honestyNotes(data);
  const members = memberBars(data.members);
  const items = data.top_items.slice(0, 5);
  const historyHref = isCurrent ? "/history" : `/history?month=${month}`;
  const totalChange = change(
    percentChange(data.total_paise, data.prev_total_paise),
  );

  return (
    <main className="flex w-full flex-1 flex-col bg-muted">
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col">
        <h1 className="sr-only">Insights</h1>
        <div className="pt-2 pb-2">
          <MonthSwitcher
            month={month}
            currentMonth={currentMonth}
            hrefFor={hrefFor(currentMonth)}
          />
        </div>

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
              className="inline-flex h-12 items-center rounded-xl bg-primary px-5 text-base font-medium text-primary-foreground"
            >
              {t.common.addExpense}
            </Link>
          </div>
        ) : (
          <div className="flex flex-col gap-6 px-4 pt-2 pb-6">
            {/* 1. Hero: the month's total, then how it splits */}
            <section
              aria-labelledby="totals"
              className="rounded-xl border bg-background p-5"
            >
              <h2
                id="totals"
                className="text-sm font-medium text-muted-foreground"
              >
                {t.insights.monthTotal(isCurrent)}
              </h2>
              <p className="mt-1 text-5xl font-bold tracking-tight tabular-nums">
                {formatINR(data.total_paise)}
              </p>
              {data.prev_total_paise > 0 && (
                <p className="mt-2 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                  {totalChange && (
                    <span className="rounded-full bg-muted px-2.5 py-0.5 font-semibold text-foreground tabular-nums">
                      {totalChange}
                    </span>
                  )}
                  <span>
                    {t.insights.prevMonth(formatINR(data.prev_total_paise))}
                  </span>
                </p>
              )}

              {/* Fixed vs variable: one whole split into two parts */}
              {data.total_paise > 0 && (
                <div className="mt-5 flex h-2 gap-0.5" aria-hidden>
                  {data.fixed_paise > 0 && (
                    <div
                      className="rounded-full bg-primary"
                      style={{ flexGrow: data.fixed_paise }}
                    />
                  )}
                  {data.variable_paise > 0 && (
                    <div
                      className="rounded-full bg-primary/35"
                      style={{ flexGrow: data.variable_paise }}
                    />
                  )}
                </div>
              )}
              <div className="mt-4 grid grid-cols-2 gap-4">
                <SplitStat
                  dotClass="bg-primary"
                  label={t.insights.fixed}
                  value={formatINR(data.fixed_paise)}
                  hint={t.insights.fixedHint}
                />
                <SplitStat
                  dotClass="bg-primary/35"
                  label={t.insights.variable}
                  value={formatINR(data.variable_paise)}
                  hint={t.insights.variableHint}
                />
              </div>
            </section>

            {/* 2. The one thing to notice */}
            {headline && (
              <section className="flex items-center gap-4 rounded-xl border bg-background p-4">
                <span
                  className="flex size-14 shrink-0 items-center justify-center rounded-xl bg-muted text-3xl"
                  aria-hidden
                >
                  {headline.emoji}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm text-muted-foreground">
                    {t.insights.top(isCurrent)}
                  </p>
                  <p className="mt-0.5 flex items-baseline justify-between gap-2">
                    <span className="truncate text-xl font-bold">
                      {headline.name}
                    </span>
                    <span className="shrink-0 text-xl font-bold tabular-nums">
                      {formatINR(headline.total)}
                    </span>
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {data.total_paise > 0 &&
                      t.insights.ofTotal(
                        Math.round((headline.total * 100) / data.total_paise),
                      )}
                    {headline.change !== null && (
                      <>
                        {" "}
                        ·{" "}
                        {t.insights.vsLastMonth(change(headline.change) ?? "")}
                      </>
                    )}
                  </p>
                </div>
              </section>
            )}

            {/* 3. Variable spending by category */}
            {bars.length > 0 && (
              <section aria-labelledby="by-category">
                <SectionLabel id="by-category">
                  {t.insights.byCategory}
                </SectionLabel>
                <SettingsCard>
                  <ul className="divide-y divide-border/70">
                    {bars.map((b) => (
                      <BarRow
                        key={b.category_id}
                        lead={<EmojiBadge>{b.emoji}</EmojiBadge>}
                        label={b.name}
                        value={formatINR(b.total_paise)}
                        note={
                          b.change === null
                            ? t.insights.isNew
                            : change(b.change)
                        }
                        widthPct={b.widthPct}
                      />
                    ))}
                  </ul>
                </SettingsCard>
                <p className="px-1 pt-2 text-xs text-muted-foreground">
                  {t.insights.vsLegend}
                </p>
              </section>
            )}

            {/* 4. Top repeated items */}
            {items.length > 0 && (
              <section aria-labelledby="top-items">
                <SectionLabel id="top-items">
                  {t.insights.topItems}
                </SectionLabel>
                <SettingsCard>
                  <ul className="divide-y divide-border/70">
                    {items.map((i) => (
                      <li
                        key={i.item_id}
                        className="flex min-h-16 items-center gap-3 px-4 py-2.5"
                      >
                        <EmojiBadge>
                          <ItemVisual
                            emoji={i.emoji}
                            imageUrl={i.image_url}
                            className="text-xl"
                          />
                        </EmojiBadge>
                        <div className="flex min-w-0 flex-1 flex-col">
                          <span className="truncate text-base">{i.name}</span>
                          <span className="text-xs text-muted-foreground">
                            {t.insights.times(i.times)}
                          </span>
                        </div>
                        {i.total_paise > 0 && (
                          <span className="shrink-0 text-base font-semibold tabular-nums">
                            {formatINR(i.total_paise)}
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                </SettingsCard>
              </section>
            )}

            {/* 5. Per member */}
            {members.length > 1 && (
              <section aria-labelledby="members">
                <SectionLabel id="members">{t.insights.byMember}</SectionLabel>
                <SettingsCard>
                  <ul className="divide-y divide-border/70">
                    {members.map((m) => {
                      const name = firstName(m.display_name, t.common.someone);
                      return (
                        <BarRow
                          key={m.user_id}
                          lead={<Avatar name={name} />}
                          label={
                            m.user_id === ctx.user.id ? (
                              <>
                                {name}{" "}
                                <span className="text-muted-foreground">
                                  {t.common.you}
                                </span>
                              </>
                            ) : (
                              name
                            )
                          }
                          value={formatINR(m.total_paise)}
                          note={t.common.entries(m.bill_count)}
                          widthPct={m.widthPct}
                        />
                      );
                    })}
                  </ul>
                </SettingsCard>
              </section>
            )}

            {/* 6. Data honesty: quiet footnotes, except the actionable "price missing" */}
            <section aria-labelledby="honesty" className="flex flex-col gap-3">
              <h2 id="honesty" className="sr-only">
                {t.insights.honestyAria}
              </h2>
              {data.price_missing_count > 0 && (
                <div className="flex gap-3 rounded-xl border border-orange-200 bg-orange-50 p-4 text-sm">
                  <TriangleAlert
                    className="size-5 shrink-0 text-orange-700"
                    aria-hidden
                  />
                  <p>
                    <span className="font-semibold text-orange-900">
                      {t.insights.priceMissing(data.price_missing_count)}
                    </span>{" "}
                    {t.insights.notCounted}{" "}
                    <Link
                      href={historyHref}
                      className="font-medium text-primary underline underline-offset-4"
                    >
                      {t.insights.addInHistory}
                    </Link>
                  </p>
                </div>
              )}
              <div className="flex gap-2 px-1 text-xs text-muted-foreground">
                <Info className="mt-px size-4 shrink-0" aria-hidden />
                <div className="flex flex-col gap-1">
                  {notes.itemised && (
                    <p>
                      {t.insights.itemised(
                        notes.itemised.name,
                        notes.itemised.pct,
                      )}
                    </p>
                  )}
                  <p>{t.insights.other(notes.otherPct)}</p>
                  {notes.otherHint && (
                    <p className="text-foreground">{t.insights.otherTip}</p>
                  )}
                </div>
              </div>
            </section>

            {/* 7. Send the month's summary to the family group */}
            <ShareSummaryButton
              summary={monthSummaryText(t, data, { spaceName: ctx.space.name, month, isCurrent })}
              path={`/insights?month=${month}`}
            />
          </div>
        )}
      </div>
    </main>
  );
}

/** Fixed / Variable figure under the hero total, keyed to the split bar by its dot. */
function SplitStat({
  dotClass,
  label,
  value,
  hint,
}: {
  dotClass: string;
  label: string;
  value: string;
  hint: string;
}) {
  return (
    <div className="flex flex-col">
      <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
        <span className={`size-2 rounded-full ${dotClass}`} aria-hidden />
        {label}
      </p>
      <p className="text-xl font-semibold tabular-nums">{value}</p>
      <p className="text-xs text-muted-foreground">{hint}</p>
    </div>
  );
}

/** Emoji (or item picture) in a soft rounded square. */
function EmojiBadge({ children }: { children: React.ReactNode }) {
  return (
    <span
      className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-muted text-xl"
      aria-hidden
    >
      {children}
    </span>
  );
}
