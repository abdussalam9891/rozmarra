import type { BudgetStatus } from "@/lib/budget";
import { budgetLine } from "@/lib/budget-text";
import type { Dict } from "@/lib/i18n";
import { formatINR } from "@/lib/money";

/**
 * Top of Insights: how much of the month's budget is used, as a bar, with a
 * tick at "where you'd be today if spending were even". The text carries
 * every number, so nothing depends on the bar or its colour. Ink like the
 * category bars, never red; over the budget the overflow at its end is burnt
 * orange, and the words stay encouraging.
 * A past month shows how it ended, without the tick.
 */
export function BudgetBar({ t, status, includeFixed }: { t: Dict; status: BudgetStatus; includeFixed: boolean }) {
  const over = status.overPaise > 0;
  const fillPct = Math.min(100, (status.spentPaise * 100) / status.amountPaise);
  // When over, the budget is this share of the bar; the rest is the overflow.
  const budgetPct = over ? (status.amountPaise * 100) / status.spentPaise : 100;
  const { text } = budgetLine(t, status);

  const summary = status.isCurrent
    ? over
      ? null
      : `${text} · ${t.budget.daysLeft(status.daysLeft)}`
    : over
      ? t.budget.pastOver(formatINR(status.overPaise))
      : t.budget.pastUnder(formatINR(status.remainingPaise));

  return (
    <section id="budget" aria-labelledby="budget-title" className="scroll-mt-24 rounded-[18px] bg-surface px-4 pt-3.5 pb-4">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="budget-title" className="eyebrow">
          {t.budget.section}
        </h2>
        <span className="text-sm text-ink-2 tabular-nums">{Math.min(status.usedPct, 999)}%</span>
      </div>
      <p className="mt-1.5 text-base font-semibold tabular-nums">
        {t.budget.used(formatINR(status.spentPaise), formatINR(status.amountPaise))}
      </p>

      <div className="relative mt-3 mb-1" aria-hidden>
        <div className="h-2.5 w-full overflow-hidden rounded-full bg-sunk">
          {fillPct > 0 && (
            <div className="flex h-full" style={{ width: `${fillPct}%` }}>
              <div className="rz-bar h-full bg-ink" style={{ width: `${budgetPct}%` }} />
              {over && <div className="h-full flex-1 bg-danger" />}
            </div>
          )}
        </div>
        {status.isCurrent && (
          <span
            className="absolute -top-1 -bottom-1 w-[3px] -translate-x-1/2 rounded-full bg-gold ring-2 ring-surface"
            style={{ left: `${over ? (status.expectedPct * budgetPct) / 100 : status.expectedPct}%` }}
          />
        )}
      </div>

      {status.isCurrent && (
        <p className="mt-2 flex items-center gap-2 text-xs text-ink-2">
          <span className="inline-block h-3 w-[3px] rounded-full bg-gold" aria-hidden />
          {t.budget.tick}
        </p>
      )}

      {over && status.isCurrent ? (
        <p className="mt-2.5 text-sm">
          <span className="font-medium text-danger tabular-nums">{text}</span>
          <span className="text-ink-2"> · {t.budget.overNote}</span>
        </p>
      ) : (
        summary && <p className="mt-2.5 text-sm text-ink-2 tabular-nums">{summary}</p>
      )}
      <p className="mt-1 text-xs text-ink-2">{includeFixed ? t.budget.withFixed : t.budget.dayToDayOnly}</p>
    </section>
  );
}
