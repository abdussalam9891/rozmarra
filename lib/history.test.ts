import { describe, expect, it } from "vitest";
import { billTitle, firstName, editBillHref, historyHref, type HistoryItem } from "./history";

const item = (name: string): HistoryItem => ({
  item_id: name,
  name,
  emoji: "🛒",
  image_url: null,
  qty: 1,
  unit: "pcs",
  price_paise: null,
});

describe("firstName", () => {
  it("takes the first word", () => {
    expect(firstName("Asha Khan")).toBe("Asha");
    expect(firstName("  Ammi ")).toBe("Ammi");
  });
  it("falls back for unknown adders", () => {
    expect(firstName(null)).toBe("Koi");
    expect(firstName("   ")).toBe("Koi");
  });
});

describe("billTitle", () => {
  it("uses the category when there are no items", () => {
    expect(billTitle({ category_name: "Doodh & Dairy", note: null, items: [] })).toBe("Doodh & Dairy");
  });
  it("lists up to two items, then +N", () => {
    expect(billTitle({ category_name: "x", note: null, items: [item("Milk")] })).toBe("Milk");
    expect(billTitle({ category_name: "x", note: null, items: [item("Milk"), item("Bread")] })).toBe(
      "Milk, Bread",
    );
    expect(
      billTitle({
        category_name: "x",
        note: null,
        items: [item("Milk"), item("Bread"), item("Eggs"), item("Butter")],
      }),
    ).toBe("Milk, Bread +2");
  });
  it("uses the note in any category, unless there are items", () => {
    const other = { category_name: "अन्य", is_other: true, note: "Birthday gift", items: [] };
    expect(billTitle(other)).toBe("Birthday gift");
    expect(billTitle({ ...other, note: null })).toBe("अन्य");
    expect(billTitle({ ...other, note: "   " })).toBe("अन्य");
    expect(billTitle({ ...other, items: [item("Milk")] })).toBe("Milk");
    expect(billTitle({ category_name: "Bills", note: " Jio recharge ", items: [] })).toBe("Jio recharge");
  });
});

describe("historyHref", () => {
  const base = { month: "2026-12", member: null, category: null };

  it("is bare for the current month with no filters", () => {
    expect(historyHref(base, "2026-12")).toBe("/history");
  });
  it("adds the month only when it isn't the current one", () => {
    expect(historyHref(base, "2026-12", { month: "2026-11" })).toBe("/history?month=2026-11");
  });
  it("keeps filters and lets a patch clear them", () => {
    const f = { ...base, member: "m1", category: "c1" };
    expect(historyHref(f, "2026-12")).toBe("/history?member=m1&category=c1");
    expect(historyHref(f, "2026-12", { member: null, category: null })).toBe("/history");
    expect(historyHref(f, "2026-12", { month: "2026-11" })).toBe(
      "/history?month=2026-11&member=m1&category=c1",
    );
  });
});

describe("editBillHref", () => {
  it("comes back to the same filters, and can put the cursor in the amount", () => {
    expect(editBillHref("b1", "/history")).toBe("/history/b1/edit?back=%2Fhistory");
    const url = new URL(editBillHref("b1", "/history?month=2026-11&member=x", true), "https://x.test");
    expect(url.searchParams.get("back")).toBe("/history?month=2026-11&member=x");
    expect(url.searchParams.get("focus")).toBe("amount");
  });
  it("stays inside the demo", () => {
    expect(editBillHref("b1", "/demo/history", false, "/demo/history")).toBe(
      "/demo/history/b1/edit?back=%2Fdemo%2Fhistory",
    );
  });
});
