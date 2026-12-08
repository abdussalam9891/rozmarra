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
  timesLabel,
  variableCategoryBars,
} from "@/lib/insights";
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

  const data = await getMonthInsights(ctx.space.id, month);
  const isCurrent = month === currentMonth;
  const monthWord = isCurrent ? "Is mahine" : "Us mahine";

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
            {isCurrent ? "Is mahine abhi kuch nahi — ➕ dabao" : "Us mahine kuch nahi likha gaya."}
          </p>
          <Link
            href="/add"
            className="inline-flex h-12 items-center rounded-xl bg-primary px-5 text-base font-medium text-primary-foreground"
          >
            Kharcha add karo
          </Link>
        </div>
      ) : (
        <div className="flex flex-col gap-6 px-4 py-4">
          {/* 1. The sentence */}
          {headline && (
            <p className="text-xl leading-snug font-semibold">
              {monthWord} sabse zyada: {headline.name} {formatINR(headline.total)}
              {headline.change !== null && (
                <span className="font-normal text-muted-foreground">
                  {" "}
                  (pichle mahine se {changeLabel(headline.change)})
                </span>
              )}
            </p>
          )}

          {/* 2. Totals */}
          <section aria-labelledby="totals" className="flex flex-col gap-3">
            <h2 id="totals" className="sr-only">
              Total
            </h2>
            <div>
              <p className="text-sm text-muted-foreground">{monthWord} ka total</p>
              <p className="text-4xl font-bold tabular-nums">{formatINR(data.total_paise)}</p>
              {data.prev_total_paise > 0 && (
                <p className="text-sm text-muted-foreground">
                  Pichla mahina {formatINR(data.prev_total_paise)}
                </p>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-xl bg-muted p-3">
                <p className="text-sm text-muted-foreground">Fixed</p>
                <p className="text-xl font-semibold tabular-nums">{formatINR(data.fixed_paise)}</p>
                <p className="text-xs text-muted-foreground">Rent, bills, fees</p>
              </div>
              <div className="rounded-xl bg-muted p-3">
                <p className="text-sm text-muted-foreground">Variable</p>
                <p className="text-xl font-semibold tabular-nums">{formatINR(data.variable_paise)}</p>
                <p className="text-xs text-muted-foreground">Roz ka kharcha</p>
              </div>
            </div>
          </section>

          {/* 3. Variable spending by category */}
          {bars.length > 0 && (
            <section aria-labelledby="by-category" className="flex flex-col gap-3">
              <h2 id="by-category" className="text-base font-semibold">
                Roz ka kharcha, category se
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
                    note={b.change === null ? "naya" : changeLabel(b.change)}
                    widthPct={b.widthPct}
                  />
                ))}
              </ul>
              <p className="text-xs text-muted-foreground">↑ / ↓ pichle mahine ke muqable</p>
            </section>
          )}

          {/* 4. Top repeated items */}
          {items.length > 0 && (
            <section aria-labelledby="top-items" className="flex flex-col gap-2">
              <h2 id="top-items" className="text-base font-semibold">
                Sabse zyada liye gaye items
              </h2>
              <ul className="divide-y rounded-xl border">
                {items.map((i) => (
                  <li key={i.item_id} className="flex items-center gap-3 px-3 py-2.5">
                    <ItemVisual emoji={i.emoji} imageUrl={i.image_url} className="w-8 shrink-0 text-center" />
                    <span className="min-w-0 flex-1 truncate text-base">{i.name}</span>
                    <span className="shrink-0 text-sm text-muted-foreground tabular-nums">
                      {timesLabel(i.times)}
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
                Kisne kitna likha
              </h2>
              <ul className="flex flex-col gap-4">
                {members.map((m) => (
                  <BarRow
                    key={m.user_id}
                    label={m.user_id === ctx.user.id ? `${firstName(m.display_name)} (aap)` : firstName(m.display_name)}
                    value={formatINR(m.total_paise)}
                    note={m.bill_count === 1 ? "1 entry" : `${m.bill_count} entries`}
                    widthPct={m.widthPct}
                  />
                ))}
              </ul>
            </section>
          )}

          {/* 6. Data honesty */}
          <section aria-labelledby="honesty" className="flex flex-col gap-1.5 rounded-xl bg-muted p-3 text-sm">
            <h2 id="honesty" className="sr-only">
              Data kitna pakka hai
            </h2>
            {notes.itemised && (
              <p>
                {notes.itemised.name} ka {notes.itemised.pct}% itemised hai.
              </p>
            )}
            <p>Other: {notes.otherPct}% of spend.</p>
            {notes.otherHint && (
              <p className="text-muted-foreground">
                Tip: “Other” mein zyada kharcha hai. Sahi category chunoge to insights behtar honge.
              </p>
            )}
            {data.price_missing_count > 0 && (
              <p>
                <span className="font-medium text-orange-800">
                  {data.price_missing_count} entries mein price missing hai
                </span>{" "}
                — ye total mein nahi gine.{" "}
                <Link href={historyHref} className="text-primary underline underline-offset-4">
                  History mein amount daalo
                </Link>
              </p>
            )}
          </section>
        </div>
      )}
    </main>
  );
}
