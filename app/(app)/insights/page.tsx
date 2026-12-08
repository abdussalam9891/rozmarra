import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ItemVisual } from "@/components/add/item-visual";
import { BarRow } from "@/components/insights/bar-row";
import { MonthSwitcher } from "@/components/month-switcher";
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
import { formatINR } from "@/lib/money";
import { getCurrentContext } from "@/lib/spaces";

export const metadata: Metadata = { title: "Insights · Rozmarra" };

const hrefFor = (current: MonthKey) => (m: MonthKey) =>
  m === current ? "/insights" : `/insights?month=${m}`;

export default async function InsightsPage({ searchParams }: PageProps<"/insights">) {
  const ctx = await getCurrentContext();
  if (!ctx) redirect("/login");
  if (!ctx.space) redirect("/welcome");

  const query = await searchParams;
  const currentMonth = currentMonthIST();
  const asked = typeof query.month === "string" ? query.month : null;
  const month = asked && isMonthKey(asked) && asked <= currentMonth ? asked : currentMonth;

  const [data, t] = await Promise.all([getMonthInsights(ctx.space.id, month), getT()]);
  const isCurrent = month === currentMonth;
  const change = (c: number | null) => changeLabel(c, t.insights.same);

  const headline = headlineCategory(data.categories);
  const bars = variableCategoryBars(data.categories);
  const notes = honestyNotes(data);
  const members = memberBars(data.members);
  const items = data.top_items.slice(0, 5);
  const historyHref = isCurrent ? "/history" : `/history?month=${month}`;

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col">
      <h1 className="sr-only">Insights</h1>
      <div className="border-b pt-2 pb-2">
        <MonthSwitcher month={month} currentMonth={currentMonth} hrefFor={hrefFor(currentMonth)} />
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
        <div className="flex flex-col gap-6 px-4 py-4">
          {/* 1. The sentence */}
          {headline && (
            <p className="text-xl leading-snug font-semibold">
              {t.insights.top(isCurrent)} {headline.name} {formatINR(headline.total)}
              {headline.change !== null && (
                <span className="font-normal text-muted-foreground">
                  {" "}
                  {t.insights.vsLastMonth(change(headline.change) ?? "")}
                </span>
              )}
            </p>
          )}

          {/* 2. Totals */}
          <section aria-labelledby="totals" className="flex flex-col gap-3">
            <h2 id="totals" className="sr-only">
              {t.insights.totalAria}
            </h2>
            <div>
              <p className="text-sm text-muted-foreground">{t.insights.monthTotal(isCurrent)}</p>
              <p className="text-4xl font-bold tabular-nums">{formatINR(data.total_paise)}</p>
              {data.prev_total_paise > 0 && (
                <p className="text-sm text-muted-foreground">
                  {t.insights.prevMonth(formatINR(data.prev_total_paise))}
                </p>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-xl bg-muted p-3">
                <p className="text-sm text-muted-foreground">{t.insights.fixed}</p>
                <p className="text-xl font-semibold tabular-nums">{formatINR(data.fixed_paise)}</p>
                <p className="text-xs text-muted-foreground">{t.insights.fixedHint}</p>
              </div>
              <div className="rounded-xl bg-muted p-3">
                <p className="text-sm text-muted-foreground">{t.insights.variable}</p>
                <p className="text-xl font-semibold tabular-nums">{formatINR(data.variable_paise)}</p>
                <p className="text-xs text-muted-foreground">{t.insights.variableHint}</p>
              </div>
            </div>
          </section>

          {/* 3. Variable spending by category */}
          {bars.length > 0 && (
            <section aria-labelledby="by-category" className="flex flex-col gap-3">
              <h2 id="by-category" className="text-base font-semibold">
                {t.insights.byCategory}
              </h2>
              <ul className="flex flex-col gap-4">
                {bars.map((b) => (
                  <BarRow
                    key={b.category_id}
                    label={
                      <>
                        <span aria-hidden>{b.emoji} </span>
                        {b.name}
                      </>
                    }
                    value={formatINR(b.total_paise)}
                    note={b.change === null ? t.insights.isNew : change(b.change)}
                    widthPct={b.widthPct}
                  />
                ))}
              </ul>
              <p className="text-xs text-muted-foreground">{t.insights.vsLegend}</p>
            </section>
          )}

          {/* 4. Top repeated items */}
          {items.length > 0 && (
            <section aria-labelledby="top-items" className="flex flex-col gap-2">
              <h2 id="top-items" className="text-base font-semibold">
                {t.insights.topItems}
              </h2>
              <ul className="divide-y rounded-xl border">
                {items.map((i) => (
                  <li key={i.item_id} className="flex items-center gap-3 px-3 py-2.5">
                    <ItemVisual emoji={i.emoji} imageUrl={i.image_url} className="w-8 shrink-0 text-center" />
                    <span className="min-w-0 flex-1 truncate text-base">{i.name}</span>
                    <span className="shrink-0 text-sm text-muted-foreground tabular-nums">
                      {t.insights.times(i.times)}
                      {i.total_paise > 0 && (
                        <>
                          {" · "}
                          <span className="font-semibold text-foreground">{formatINR(i.total_paise)}</span>
                        </>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* 5. Per member */}
          {members.length > 1 && (
            <section aria-labelledby="members" className="flex flex-col gap-3">
              <h2 id="members" className="text-base font-semibold">
                {t.insights.byMember}
              </h2>
              <ul className="flex flex-col gap-4">
                {members.map((m) => (
                  <BarRow
                    key={m.user_id}
                    label={
                      m.user_id === ctx.user.id
                        ? `${firstName(m.display_name, t.common.someone)} ${t.common.you}`
                        : firstName(m.display_name, t.common.someone)
                    }
                    value={formatINR(m.total_paise)}
                    note={t.common.entries(m.bill_count)}
                    widthPct={m.widthPct}
                  />
                ))}
              </ul>
            </section>
          )}

          {/* 6. Data honesty */}
          <section aria-labelledby="honesty" className="flex flex-col gap-1.5 rounded-xl bg-muted p-3 text-sm">
            <h2 id="honesty" className="sr-only">
              {t.insights.honestyAria}
            </h2>
            {notes.itemised && (
              <p>
                {t.insights.itemised(notes.itemised.name, notes.itemised.pct)}
              </p>
            )}
            <p>{t.insights.other(notes.otherPct)}</p>
            {notes.otherHint && (
              <p className="text-muted-foreground">
                {t.insights.otherTip}
              </p>
            )}
            {data.price_missing_count > 0 && (
              <p>
                <span className="font-medium text-orange-800">
                  {t.insights.priceMissing(data.price_missing_count)}
                </span>{" "}
                {t.insights.notCounted}{" "}
                <Link href={historyHref} className="text-primary underline underline-offset-4">
                  {t.insights.addInHistory}
                </Link>
              </p>
            )}
          </section>
        </div>
      )}
    </main>
  );
}
