import { describe, expect, it } from "vitest";
import {
  bannerLevel,
  budgetAlertLevels,
  budgetSpent,
  budgetStatus,
  daysInMonth,
  lastMonthSpent,
  statusOf,
  suggestedBudget,
  toBudgetData,
  topLevel,
  type BudgetData,
} from "./budget";

const data = (patch: Partial<BudgetData> = {}): BudgetData => ({
  month: "2026-12",
  amountPaise: 2_000_000,
  includeFixed: false,
  effectiveFrom: "2026-12",
  spentVariablePaise: 0,
  spentAllPaise: 0,
  prevVariablePaise: 0,
  prevAllPaise: 0,
  prevFull: true,
  ...patch,
});

const at = (amountPaise: number, spentPaise: number, today: string, month = today.slice(0, 7)) =>
  budgetStatus({ amountPaise, spentPaise, month, today });

describe("daysInMonth", () => {
  it("knows short months and leap years", () => {
    expect(daysInMonth("2026-02")).toBe(28);
    expect(daysInMonth("2028-02")).toBe(29);
    expect(daysInMonth("2026-04")).toBe(30);
    expect(daysInMonth("2026-12")).toBe(31);
  });
});

describe("budgetStatus", () => {
  it("mid-month: remaining, per day from today on, used and expected", () => {
    // ₹20,000 budget, ₹12,400 spent, 14 Dec: 18 days left including today.
    const s = at(2_000_000, 1_240_000, "2026-12-14");
    expect(s.remainingPaise).toBe(760_000);
    expect(s.daysLeft).toBe(18);
    expect(s.perDayPaise).toBe(42_200); // ₹7,600 / 18 = ₹422.2 → ₹422
    expect(s.usedPct).toBe(62);
    expect(s.expectedPct).toBeCloseTo((14 / 31) * 100);
    expect(s.overPaise).toBe(0);
    expect(s.isCurrent).toBe(true);
  });

  it("floors per day to whole rupees, never rounding up", () => {
    expect(at(10_050, 0, "2026-12-29").perDayPaise).toBe(3_300); // ₹100.50 / 3 = ₹33.5 → ₹33
    expect(at(29_900, 0, "2026-12-29").perDayPaise).toBe(9_900); // ₹99.67 → ₹99
  });

  it("on the last day, everything left is for today", () => {
    const s = at(1_000_000, 987_650, "2026-12-31");
    expect(s.daysLeft).toBe(1);
    expect(s.perDayPaise).toBe(12_300); // ₹123.50 → ₹123
    expect(s.expectedPct).toBe(100);
  });

  it("February: 28 days, and 29 in a leap year", () => {
    expect(at(280_000, 0, "2026-02-28").daysLeft).toBe(1);
    expect(at(280_000, 0, "2026-02-01").daysLeft).toBe(28);
    expect(at(280_000, 0, "2026-02-01").perDayPaise).toBe(10_000);
    expect(at(290_000, 0, "2028-02-28").daysLeft).toBe(2);
    expect(at(290_000, 0, "2028-02-29").expectedPct).toBe(100);
  });

  it("on the 1st, the whole month is ahead", () => {
    const s = at(3_100_000, 0, "2027-01-01");
    expect(s.daysLeft).toBe(31);
    expect(s.perDayPaise).toBe(100_000);
    expect(s.expectedPct).toBeCloseTo(100 / 31);
  });

  it("a month that has ended: no per day, expected 100%, no alerts", () => {
    // The 1st of January looking back at December.
    const s = at(2_000_000, 2_500_000, "2027-01-01", "2026-12");
    expect(s.isCurrent).toBe(false);
    expect(s.daysLeft).toBe(0);
    expect(s.perDayPaise).toBeNull();
    expect(s.expectedPct).toBe(100);
    expect(s.overPaise).toBe(500_000);
    expect(budgetAlertLevels(s)).toEqual([]);
  });

  it("over budget: how far over, nothing per day", () => {
    const s = at(2_000_000, 2_034_000, "2026-12-20");
    expect(s.remainingPaise).toBe(-34_000);
    expect(s.overPaise).toBe(34_000);
    expect(s.perDayPaise).toBeNull();
    expect(s.usedPct).toBe(101);
  });

  it("exactly at the budget: nothing left, not over", () => {
    const s = at(2_000_000, 2_000_000, "2026-12-20");
    expect(s.remainingPaise).toBe(0);
    expect(s.overPaise).toBe(0);
    expect(s.perDayPaise).toBeNull();
  });

  it("less than ₹1 a day left: ₹0 a day (the header then leaves it out)", () => {
    expect(at(1_000_000, 999_950, "2026-12-01").perDayPaise).toBe(0);
  });

  it("refuses a zero or broken budget", () => {
    expect(() => at(0, 0, "2026-12-01")).toThrow();
    expect(() => at(1.5, 0, "2026-12-01")).toThrow();
  });
});

describe("budgetAlertLevels", () => {
  it("80%: exactly 80 counts, a paisa less doesn't", () => {
    expect(budgetAlertLevels(at(1_000_000, 800_000, "2026-12-28"))).toEqual(["80"]);
    expect(budgetAlertLevels(at(1_000_000, 799_999, "2026-12-28"))).toEqual([]);
  });

  it("100%: at or over the budget, with 80% too", () => {
    expect(budgetAlertLevels(at(1_000_000, 1_000_000, "2026-12-28"))).toEqual(["100", "80"]);
    expect(budgetAlertLevels(at(1_000_000, 999_999, "2026-12-28"))).toEqual(["80"]);
  });

  it("pace: used ≥ expected + 25 points, only while expected ≤ 60%", () => {
    // 18 Dec: expected 18/31 = 58.06%, so pace needs ≥ 83.06% (103/124 of the budget).
    expect(budgetAlertLevels(at(124_000, 103_000, "2026-12-18"))).toEqual(["80", "pace"]);
    expect(budgetAlertLevels(at(124_000, 102_999, "2026-12-18"))).toEqual(["80"]);
    // 19 Dec: expected 61.3% > 60%, too late for pace.
    expect(budgetAlertLevels(at(124_000, 120_000, "2026-12-19"))).toEqual(["80"]);
  });

  it("pace early in the month, well before 80%", () => {
    // 5 Dec: expected 16.1%; ₹4,500 of ₹10,000 (45%) is 25+ points ahead.
    expect(budgetAlertLevels(at(1_000_000, 450_000, "2026-12-05"))).toEqual(["pace"]);
    expect(budgetAlertLevels(at(1_000_000, 400_000, "2026-12-05"))).toEqual([]);
  });

  it("pace in February: day 16 is ≤ 60%, day 17 is not", () => {
    // 16/28 = 57.1% → needs ≥ 82.1%
    expect(budgetAlertLevels(at(1_000_000, 830_000, "2026-02-16"))).toContain("pace");
    expect(budgetAlertLevels(at(1_000_000, 830_000, "2026-02-17"))).not.toContain("pace");
  });

  it("budget set mid-month: the whole month's spending counts, expected follows the calendar", () => {
    // Set on 20 Dec with ₹9,000 of ₹10,000 already spent since the 1st.
    const s = statusOf(data({ amountPaise: 1_000_000, spentVariablePaise: 900_000, spentAllPaise: 1_500_000 }), "2026-12-20")!;
    expect(s.spentPaise).toBe(900_000);
    expect(s.daysLeft).toBe(12);
    expect(s.perDayPaise).toBe(8_300); // ₹1,000 / 12 = ₹83.3
    expect(budgetAlertLevels(s)).toEqual(["80"]); // 64.5% expected: past the pace window
  });
});

describe("topLevel and bannerLevel", () => {
  it("talks about the most serious level", () => {
    expect(topLevel(["80", "pace"])).toBe("80");
    expect(topLevel(["pace", "100", "80"])).toBe("100");
    expect(topLevel([])).toBeNull();
  });

  it("a closed banner stays closed for its level; a higher level still shows", () => {
    expect(bannerLevel(["80"], [])).toBe("80");
    expect(bannerLevel(["80"], ["80"])).toBeNull();
    expect(bannerLevel(["100", "80"], ["80"])).toBe("100");
    expect(bannerLevel(["100", "80"], ["100"])).toBeNull();
    expect(bannerLevel([], [])).toBeNull();
  });
});

describe("budgetSpent and statusOf", () => {
  it("counts day-to-day only unless monthly ones are included", () => {
    const d = data({ spentVariablePaise: 100, spentAllPaise: 900 });
    expect(budgetSpent(d)).toBe(100);
    expect(budgetSpent({ ...d, includeFixed: true })).toBe(900);
  });

  it("no budget (never set, or off): no status", () => {
    expect(statusOf(data({ amountPaise: null }), "2026-12-14")).toBeNull();
  });
});

describe("suggestedBudget", () => {
  it("last month less 10%, down to ₹500", () => {
    // ₹12,400 → ₹11,160 → ₹11,000
    const d = data({ prevVariablePaise: 1_240_000, prevAllPaise: 3_240_000 });
    expect(suggestedBudget(d, false)).toBe(1_100_000);
    // with monthly ones: ₹32,400 → ₹29,160 → ₹29,000
    expect(suggestedBudget(d, true)).toBe(2_900_000);
    expect(lastMonthSpent(d, true)).toBe(3_240_000);
  });

  it("exact multiples stay put", () => {
    expect(suggestedBudget(data({ prevVariablePaise: 500_000 }), false)).toBe(450_000);
  });

  it("no full last month, or nothing worth suggesting: none", () => {
    expect(suggestedBudget(data({ prevFull: false, prevVariablePaise: 1_240_000 }), false)).toBeNull();
    expect(suggestedBudget(data({ prevVariablePaise: 0 }), false)).toBeNull();
    expect(suggestedBudget(data({ prevVariablePaise: 50_000 }), false)).toBeNull(); // ₹450 → ₹0
    expect(lastMonthSpent(data({ prevVariablePaise: 0 }), false)).toBeNull();
  });
});

describe("toBudgetData", () => {
  it("reads get_budget()'s jsonb, bigints as strings or numbers", () => {
    expect(
      toBudgetData({
        month: "2026-12",
        amount_paise: "2000000",
        include_fixed: true,
        effective_from: "2026-11",
        spent_variable_paise: 1,
        spent_all_paise: "2",
        prev_variable_paise: 3,
        prev_all_paise: 4,
        prev_full: false,
      }),
    ).toEqual(
      data({
        amountPaise: 2_000_000,
        includeFixed: true,
        effectiveFrom: "2026-11",
        spentVariablePaise: 1,
        spentAllPaise: 2,
        prevVariablePaise: 3,
        prevAllPaise: 4,
        prevFull: false,
      }),
    );
    expect(toBudgetData({ ...rawNone, amount_paise: null }).amountPaise).toBeNull();
  });
});

const rawNone = {
  month: "2026-12",
  amount_paise: null,
  include_fixed: false,
  effective_from: null,
  spent_variable_paise: 0,
  spent_all_paise: 0,
  prev_variable_paise: 0,
  prev_all_paise: 0,
  prev_full: false,
};
