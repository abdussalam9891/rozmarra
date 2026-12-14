// Which budget banners this phone closed, per home and month. Apart from
// lib/budget.ts so the demo, which stores nothing, never loads it.
import { isBudgetLevel, type BudgetLevel } from "@/lib/budget";
import type { MonthKey } from "@/lib/dates";

const key = (spaceId: string, month: MonthKey) => `rz-budget-banner-${spaceId}-${month}`;

export function budgetBannersClosed(spaceId: string, month: MonthKey): BudgetLevel[] {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(key(spaceId, month)) ?? "[]");
    return Array.isArray(raw) ? raw.filter(isBudgetLevel) : [];
  } catch {
    return []; // storage blocked: the banner shows again, which is harmless
  }
}

export function closeBudgetBanner(spaceId: string, month: MonthKey, level: BudgetLevel): void {
  try {
    const closed = new Set(budgetBannersClosed(spaceId, month)).add(level);
    localStorage.setItem(key(spaceId, month), JSON.stringify([...closed]));
  } catch {
    // storage blocked: fine, see above
  }
}
