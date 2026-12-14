import type { BudgetStatus } from "@/lib/budget";
import type { Dict } from "@/lib/i18n";
import { formatINR } from "@/lib/money";

/**
 * "₹1,240 bacha · roz ₹62 tak", or "₹340 upar" when over: the line the Add
 * header, the banner and Insights share. Per day is left out below ₹1.
 */
export function budgetLine(t: Dict, s: BudgetStatus): { text: string; over: boolean } {
  if (s.overPaise > 0) return { text: t.budget.over(formatINR(s.overPaise)), over: true };
  const left = t.budget.left(formatINR(Math.max(0, s.remainingPaise)));
  return {
    text: s.perDayPaise ? `${left} · ${t.budget.perDay(formatINR(s.perDayPaise))}` : left,
    over: false,
  };
}
