/**
 * Monthly budget maths. Pure: the totals come from get_budget() (SQL), the
 * date from lib/dates.ts (IST); everything here is integer paise.
 *
 *   spent      this month's day-to-day total (or all of it, with include_fixed)
 *   remaining  budget − spent (negative = over)
 *   per day    remaining ÷ days left including today, floored to whole ₹
 *   used %     spent ÷ budget
 *   expected % day of month ÷ days in month ("where you should be today")
 *
 * Alerts, each once a month: 80% used, 100% used, and "pace": expected ≤ 60%
 * and used ≥ expected + 25 points.
 */
import { monthKeyOf, monthRange, type ISODate, type MonthKey } from "@/lib/dates";
import { toPaise, type PaiseLike } from "@/lib/money";

export type BudgetLevel = "100" | "80" | "pace";

/** Most serious first: the one a banner or push talks about. */
export const BUDGET_LEVELS: readonly BudgetLevel[] = ["100", "80", "pace"];

export function isBudgetLevel(value: unknown): value is BudgetLevel {
  return typeof value === "string" && (BUDGET_LEVELS as readonly string[]).includes(value);
}

/** What get_budget() returns, with amounts as numbers. */
export type BudgetData = {
  month: MonthKey;
  /** null: no budget for this month (never set, or switched off). */
  amountPaise: number | null;
  includeFixed: boolean;
  /** The month the budget in force was set in. */
  effectiveFrom: MonthKey | null;
  spentVariablePaise: number;
  spentAllPaise: number;
  prevVariablePaise: number;
  prevAllPaise: number;
  /** The home was there for all of last month. */
  prevFull: boolean;
};

/** get_budget()'s jsonb, as Postgres returns it. */
export type RawBudget = {
  month: string;
  amount_paise: PaiseLike | null;
  include_fixed: boolean;
  effective_from: string | null;
  spent_variable_paise: PaiseLike;
  spent_all_paise: PaiseLike;
  prev_variable_paise: PaiseLike;
  prev_all_paise: PaiseLike;
  prev_full: boolean;
};

export function toBudgetData(raw: RawBudget): BudgetData {
  return {
    month: raw.month,
    amountPaise: raw.amount_paise === null ? null : toPaise(raw.amount_paise),
    includeFixed: raw.include_fixed,
    effectiveFrom: raw.effective_from,
    spentVariablePaise: toPaise(raw.spent_variable_paise),
    spentAllPaise: toPaise(raw.spent_all_paise),
    prevVariablePaise: toPaise(raw.prev_variable_paise),
    prevAllPaise: toPaise(raw.prev_all_paise),
    prevFull: raw.prev_full,
  };
}

export function daysInMonth(month: MonthKey): number {
  return Number(monthRange(month).lastDay.slice(8, 10));
}

/** What counts against the budget: day-to-day only, or everything. */
export function budgetSpent(data: Pick<BudgetData, "includeFixed" | "spentVariablePaise" | "spentAllPaise">): number {
  return data.includeFixed ? data.spentAllPaise : data.spentVariablePaise;
}

export type BudgetStatus = {
  amountPaise: number;
  spentPaise: number;
  /** Negative when over. */
  remainingPaise: number;
  /** How far over (0 when not). */
  overPaise: number;
  /** Whole rupees, in paise. Null for a past month, or when nothing is left. */
  perDayPaise: number | null;
  /** Days left including today; 0 for a past month. */
  daysLeft: number;
  /** Floored whole percent, e.g. 84. Can pass 100. */
  usedPct: number;
  /** Where spending "should" be today, 0–100 (fractional). 100 for a past month. */
  expectedPct: number;
  /** The month is the one `today` is in. */
  isCurrent: boolean;
  /** Day of the month today (0 for a past month). */
  day: number;
  daysInMonth: number;
};

/**
 * The month's position. `today` decides how far into the month we are: for a
 * month already over, the whole month has gone by.
 */
export function budgetStatus({
  amountPaise,
  spentPaise,
  month,
  today,
}: {
  amountPaise: number;
  spentPaise: number;
  month: MonthKey;
  today: ISODate;
}): BudgetStatus {
  if (!Number.isSafeInteger(amountPaise) || amountPaise <= 0) throw new Error(`Invalid budget: ${amountPaise}`);
  const dim = daysInMonth(month);
  const isCurrent = monthKeyOf(today) === month;
  const isPast = monthKeyOf(today) > month;
  const day = isCurrent ? Number(today.slice(8, 10)) : isPast ? dim : 0;
  const daysLeft = isCurrent ? dim - day + 1 : isPast ? 0 : dim;

  const remainingPaise = amountPaise - spentPaise;
  // Integer division of safe integers: floor to whole rupees, no floats on money.
  const perDayPaise =
    daysLeft > 0 && !isPast && remainingPaise > 0
      ? Math.floor(remainingPaise / (daysLeft * 100)) * 100
      : null;

  return {
    amountPaise,
    spentPaise,
    remainingPaise,
    overPaise: Math.max(0, -remainingPaise),
    perDayPaise,
    daysLeft,
    usedPct: Math.floor((spentPaise * 100) / amountPaise),
    expectedPct: isCurrent ? (day * 100) / dim : isPast ? 100 : 0,
    isCurrent,
    day,
    daysInMonth: dim,
  };
}

/**
 * Every alert level reached right now, most serious first. Exact integer
 * comparisons, so 80.0% counts and 79.99% doesn't. Only the current month alerts.
 */
export function budgetAlertLevels(s: BudgetStatus): BudgetLevel[] {
  if (!s.isCurrent) return [];
  const { spentPaise: spent, amountPaise: amount, day, daysInMonth: dim } = s;
  const levels: BudgetLevel[] = [];
  if (spent >= amount) levels.push("100");
  if (spent * 5 >= amount * 4) levels.push("80");
  // expected ≤ 60%  ⇔ day/dim ≤ 3/5;  used ≥ expected + 25 ⇔ spent/amount ≥ day/dim + 1/4
  if (day * 5 <= dim * 3 && 4 * spent * dim >= amount * (4 * day + dim)) levels.push("pace");
  return levels;
}

/** The level to talk about: the most serious one reached. */
export function topLevel(levels: readonly BudgetLevel[]): BudgetLevel | null {
  return BUDGET_LEVELS.find((l) => levels.includes(l)) ?? null;
}

/**
 * The in-app banner: the most serious level reached, unless this phone already
 * closed it this month. Closing 100% hides it for the month; closing 80% still
 * lets 100% through later.
 */
export function bannerLevel(levels: readonly BudgetLevel[], dismissed: readonly BudgetLevel[]): BudgetLevel | null {
  const top = topLevel(levels);
  return top && !dismissed.includes(top) ? top : null;
}

/**
 * Starting amount for setup: last month's spending (day-to-day, or all with
 * include_fixed) less 10%, rounded down to ₹500. Null without a full last month
 * or when it comes to nothing.
 */
export function suggestedBudget(data: BudgetData, includeFixed: boolean): number | null {
  const last = lastMonthSpent(data, includeFixed);
  if (last === null) return null;
  const step = 500_00;
  const amount = Math.floor(Math.floor((last * 9) / 10) / step) * step;
  return amount > 0 ? amount : null;
}

/** Last month's spending, as the suggestion counts it; null without a full last month. */
export function lastMonthSpent(data: BudgetData, includeFixed: boolean): number | null {
  if (!data.prevFull) return null;
  const last = includeFixed ? data.prevAllPaise : data.prevVariablePaise;
  return last > 0 ? last : null;
}

/** The month's status, or null when this month has no budget. */
export function statusOf(data: BudgetData, today: ISODate): BudgetStatus | null {
  if (data.amountPaise === null) return null;
  return budgetStatus({ amountPaise: data.amountPaise, spentPaise: budgetSpent(data), month: data.month, today });
}
