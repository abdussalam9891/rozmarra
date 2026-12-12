import { describe, expect, it } from "vitest";
import { english } from "./i18n/english";
import { hinglish } from "./i18n/hinglish";
import {
  changeLabel,
  changeWorthAChip,
  comparedWith,
  fixedCategoryRows,
  headlineCategory,
  honestyNotes,
  memberBars,
  monthComparison,
  percentOf,
  shortCategoryName,
  variableCategoryBars,
  type InsightCategory,
} from "./insights";

const cat = (over: Partial<InsightCategory>): InsightCategory => ({
  category_id: over.name ?? "x",
  name: "x",
  emoji: "🛒",
  is_fixed: false,
  is_other: false,
  sort_order: 1,
  total_paise: 0,
  prev_total_paise: 0,
  itemised_paise: 0,
  bill_count: 0,
  ...over,
});

const ration = cat({ name: "Ration / Groceries", total_paise: 620000, prev_total_paise: 525000, itemised_paise: 421600 });
const dairy = cat({ name: "Doodh & Dairy", total_paise: 210000, prev_total_paise: 0, sort_order: 2 });
const rent = cat({ name: "Rent / EMI", is_fixed: true, total_paise: 1500000, prev_total_paise: 1500000 });
const other = cat({ name: "Other", is_other: true, total_paise: 300000 });

describe("percentOf", () => {
  it("rounds and handles a zero whole", () => {
    expect(percentOf(68, 100)).toBe(68);
    expect(percentOf(1, 3)).toBe(33);
    expect(percentOf(5, 0)).toBe(0);
  });
});

describe("variableCategoryBars", () => {
  it("drops fixed and empty categories and ranks the rest", () => {
    const bars = variableCategoryBars([dairy, rent, ration, cat({ name: "Health", prev_total_paise: 500 })]);
    expect(bars.map((b) => b.name)).toEqual(["Ration / Groceries", "Doodh & Dairy"]);
  });

  it("computes change vs last month and relative width", () => {
    const [r, d] = variableCategoryBars([ration, dairy]);
    expect(r.change).toBe(18);
    expect(r.widthPct).toBe(100);
    expect(d.change).toBeNull(); // nothing last month
    expect(d.widthPct).toBe(34);
  });

  it("keeps tiny amounts visible", () => {
    const [, tiny] = variableCategoryBars([ration, cat({ name: "Tiny", total_paise: 100 })]);
    expect(tiny.widthPct).toBe(2);
  });
});

describe("headlineCategory", () => {
  it("is the biggest day-to-day category, as a share of day-to-day spending only", () => {
    const pct = Math.round((620000 * 100) / (ration.total_paise + dairy.total_paise));
    expect(headlineCategory([rent, ration, dairy])).toEqual({ name: "Ration", emoji: ration.emoji, total: 620000, pct, change: 18 });
  });
  it("is null when there is only fixed spending", () => {
    expect(headlineCategory([rent])).toBeNull();
  });
  it("is null for an empty month", () => {
    expect(headlineCategory([cat({ name: "Health", prev_total_paise: 500 })])).toBeNull();
  });
});

describe("shortCategoryName", () => {
  it("trims the descriptive tail", () => {
    expect(shortCategoryName("Ration / Groceries")).toBe("Ration");
    expect(shortCategoryName("Bills (Bijli, Phone, Net)")).toBe("Bills");
    expect(shortCategoryName("Doodh & Dairy")).toBe("Doodh & Dairy");
  });
});

describe("changeLabel", () => {
  it("formats arrows", () => {
    expect(changeLabel(18)).toBe("↑18%");
    expect(changeLabel(-5)).toBe("↓5%");
    expect(changeLabel(0)).toBe("utna hi");
    expect(changeLabel(null)).toBeNull();
  });
});

describe("honestyNotes", () => {
  it("reports the itemised share of the top variable category and Other's share", () => {
    const n = honestyNotes({ categories: [ration, dairy, rent, other], total_paise: 2630000 });
    expect(n.itemised).toEqual({ name: "Ration", pct: 68 });
    expect(n.otherPct).toBe(11);
    expect(n.otherHint).toBe(true);
  });
  it("has no hint at or under 10%", () => {
    const n = honestyNotes({ categories: [ration, cat({ name: "Other", is_other: true, total_paise: 62000 })], total_paise: 682000 });
    expect(n.otherPct).toBe(9);
    expect(n.otherHint).toBe(false);
  });
});

describe("memberBars", () => {
  it("scales to the biggest spender and gives zero spenders no bar", () => {
    const bars = memberBars([
      { user_id: "a", display_name: "Ammi", total_paise: 800000, bill_count: 20 },
      { user_id: "b", display_name: "Abbu", total_paise: 200000, bill_count: 4 },
      { user_id: "c", display_name: "Salam", total_paise: 0, bill_count: 0 },
    ]);
    expect(bars.map((b) => b.widthPct)).toEqual([100, 25, 0]);
  });
});

describe("fixedCategoryRows", () => {
  it("lists only fixed categories with spending, biggest first, with share and change", () => {
    const bills = cat({ name: "Bills", is_fixed: true, total_paise: 300000, prev_total_paise: 250000, sort_order: 2 });
    const fees = cat({ name: "Education", is_fixed: true, total_paise: 0, sort_order: 3 });
    const rows = fixedCategoryRows([ration, bills, rent, fees, other]);
    expect(rows.map((r) => r.name)).toEqual(["Rent / EMI", "Bills"]);
    expect(rows.map((r) => r.sharePct)).toEqual([83, 17]);
    expect(rows.map((r) => r.change)).toEqual([0, 20]);
  });

  it("is empty when nothing fixed was spent", () => {
    expect(fixedCategoryRows([ration, dairy])).toEqual([]);
  });
});

describe("changeWorthAChip", () => {
  it("only for a change of 25% or more, either way", () => {
    expect(changeWorthAChip(25)).toBe(true);
    expect(changeWorthAChip(-40)).toBe(true);
    expect(changeWorthAChip(24)).toBe(false);
    expect(changeWorthAChip(-24)).toBe(false);
    expect(changeWorthAChip(0)).toBe(false);
    expect(changeWorthAChip(null)).toBe(false);
  });
});

describe("monthComparison", () => {
  it("says which way and by how much", () => {
    expect(monthComparison(1_000_000, 790_000)).toEqual({ direction: "up", diffPaise: 210_000 });
    expect(monthComparison(500_000, 800_000)).toEqual({ direction: "down", diffPaise: 300_000 });
    expect(monthComparison(500_000, 500_000)).toEqual({ direction: "same", diffPaise: 0 });
  });
  it("is null when last month had nothing", () => {
    expect(monthComparison(500_000, 0)).toBeNull();
  });
});

describe("comparedWith", () => {
  it("names the same days while the month is going, else the month", () => {
    expect(comparedWith(hinglish, "2026-12", "2026-12", 13)).toBe("November ke pehle 13 din");
    expect(comparedWith(english, "2026-12", "2026-12", 13)).toBe("November 1–13");
    expect(comparedWith(hinglish, "2026-11", "2026-12", null)).toBe("October");
  });
  it("whole months when the SQL predates compare_days", () => {
    expect(comparedWith(hinglish, "2026-12", "2026-12", undefined)).toBe("November");
  });
});
