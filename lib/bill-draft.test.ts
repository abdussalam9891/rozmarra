import { describe, expect, it } from "vitest";
import {
  billToDraft,
  initialQty,
  linePrice,
  parseAmount,
  prefillPrice,
  qtyStep,
  reconcile,
  stepQty,
  validateDraft,
  type DraftLine,
} from "./bill-draft";

const line = (over: Partial<DraftLine> = {}): DraftLine => ({
  itemId: "11111111-1111-4111-8111-111111111111",
  unit: "pcs",
  qty: 1,
  priceText: "",
  priceEdited: false,
  ...over,
});

describe("qty steps", () => {
  it("uses 1 for counted units, 0.5 for kg/l, 50 for g/ml", () => {
    expect(qtyStep("pcs")).toBe(1);
    expect(qtyStep("packet")).toBe(1);
    expect(qtyStep("dozen")).toBe(1);
    expect(qtyStep("kg")).toBe(0.5);
    expect(qtyStep("l")).toBe(0.5);
    expect(qtyStep("g")).toBe(50);
    expect(initialQty("kg")).toBe(1);
    expect(initialQty("g")).toBe(100);
  });

  it("steps up and down, and returns 0 to remove", () => {
    expect(stepQty(1, "kg", 1)).toBe(1.5);
    expect(stepQty(1.5, "kg", -1)).toBe(1);
    expect(stepQty(0.5, "kg", -1)).toBe(0);
    expect(stepQty(1, "pcs", -1)).toBe(0);
    expect(stepQty(2, "packet", 1)).toBe(3);
  });

  it("does not drift with repeated half steps", () => {
    let q = 1;
    for (let i = 0; i < 7; i++) q = stepQty(q, "l", 1);
    expect(q).toBe(4.5);
  });

  it("caps at the maximum", () => {
    expect(stepQty(9999, "pcs", 1)).toBe(9999);
  });
});

describe("prefillPrice", () => {
  it("multiplies the last unit price by qty, in whole paise", () => {
    expect(prefillPrice(3500, 2)).toBe(7000);
    expect(prefillPrice(4999, 1.5)).toBe(7499); // 7498.5 rounds half away from zero → 7499
    expect(prefillPrice(null, 2)).toBeNull();
    expect(prefillPrice(undefined, 2)).toBeNull();
  });
});

describe("linePrice", () => {
  it("treats blank as no price", () => {
    expect(linePrice({ priceText: "  " })).toEqual({ paise: null, invalid: false });
  });
  it("parses rupees into paise", () => {
    expect(linePrice({ priceText: "35" })).toEqual({ paise: 3500, invalid: false });
  });
  it("flags junk", () => {
    expect(linePrice({ priceText: "abc" })).toEqual({ paise: null, invalid: true });
  });
});

describe("reconcile", () => {
  it("has nothing to say without items", () => {
    expect(reconcile(7000, [])).toEqual({ kind: "none" });
  });

  it("offers the items total when the bill total is empty", () => {
    expect(reconcile(null, [3500, null, 2000])).toEqual({ kind: "use_items_total", itemsTotal: 5500 });
  });

  it("is price missing with no total and no item prices", () => {
    expect(reconcile(null, [null, null])).toEqual({ kind: "price_missing" });
  });

  it("does not compare when no item has a price", () => {
    expect(reconcile(7000, [null])).toEqual({ kind: "unpriced_items", billTotal: 7000 });
  });

  it("matches, under and over", () => {
    expect(reconcile(7000, [3500, 3500]).kind).toBe("match");
    expect(reconcile(10000, [3500, null])).toEqual({
      kind: "under",
      itemsTotal: 3500,
      billTotal: 10000,
      unaccounted: 6500,
    });
    expect(reconcile(5000, [3500, 3500])).toEqual({
      kind: "over",
      itemsTotal: 7000,
      billTotal: 5000,
      excess: 2000,
    });
  });
});

describe("parseAmount", () => {
  it("allows blank", () => {
    expect(parseAmount("")).toEqual({ paise: null, error: null });
  });
  it("parses rupees", () => {
    expect(parseAmount("70")).toEqual({ paise: 7000, error: null });
    expect(parseAmount("1,200.5")).toEqual({ paise: 120050, error: null });
  });
  it("rejects zero and junk", () => {
    expect(parseAmount("0").error).not.toBeNull();
    expect(parseAmount("7o").error).not.toBeNull();
  });
});

describe("validateDraft", () => {
  const cat = "22222222-2222-4222-8222-222222222222";

  it("accepts the fast path: amount + category", () => {
    expect(validateDraft({ amountText: "70", categoryId: cat, lines: [] })).toBeNull();
  });

  it("needs an amount when there are no items", () => {
    expect(validateDraft({ amountText: "", categoryId: cat, lines: [] })).toMatch(/Amount daalo/);
  });

  it("needs a category", () => {
    expect(validateDraft({ amountText: "70", categoryId: null, lines: [] })).toBe("Category chuno");
  });

  it("asks for a total when items have prices but the bill total is empty", () => {
    expect(
      validateDraft({ amountText: "", categoryId: cat, lines: [line({ priceText: "35" })] }),
    ).toMatch(/Bill total daalo/);
  });

  it("allows price missing: items, no prices, no total", () => {
    expect(validateDraft({ amountText: "", categoryId: cat, lines: [line()] })).toBeNull();
  });

  it("rejects a bad item price", () => {
    expect(
      validateDraft({ amountText: "70", categoryId: cat, lines: [line({ priceText: "x" })] }),
    ).toBe("Item ka price sahi likho");
  });

  it("allows items over or under the bill total", () => {
    const lines = [line({ priceText: "100" })];
    expect(validateDraft({ amountText: "70", categoryId: cat, lines })).toBeNull();
    expect(validateDraft({ amountText: "700", categoryId: cat, lines })).toBeNull();
  });
});

describe("billToDraft", () => {
  const TODAY = "2026-12-08";
  const YESTERDAY = "2026-12-07";
  const MILK = "11111111-1111-4111-8111-111111111111";
  const stored = {
    id: "33333333-3333-4333-8333-333333333333",
    spent_on: TODAY,
    total_paise: 7050,
    category_id: "22222222-2222-4222-8222-222222222222",
    payment_mode: "cash",
    note: "dukaan",
    items: [{ item_id: MILK, qty: 2, unit: "packet", price_paise: 6600 }],
  };

  it("turns a stored bill into an editable draft", () => {
    const d = billToDraft(stored, TODAY, YESTERDAY);
    expect(d.amountText).toBe("70.50");
    expect(d.date).toEqual({ kind: "today" });
    expect(d.paymentMode).toBe("cash");
    expect(d.note).toBe("dukaan");
    expect(d.lines).toEqual([
      { itemId: MILK, unit: "packet", qty: 2, priceText: "66", priceEdited: true },
    ]);
  });

  it("maps dates to Kal or a picked date", () => {
    expect(billToDraft({ ...stored, spent_on: YESTERDAY }, TODAY, YESTERDAY).date).toEqual({
      kind: "yesterday",
    });
    expect(billToDraft({ ...stored, spent_on: "2026-11-30" }, TODAY, YESTERDAY).date).toEqual({
      kind: "date",
      value: "2026-11-30",
    });
  });

  it("keeps price-missing bills blank", () => {
    const d = billToDraft(
      { ...stored, total_paise: null, items: [{ ...stored.items[0], price_paise: null }] },
      TODAY,
      YESTERDAY,
    );
    expect(d.amountText).toBe("");
    expect(d.lines[0].priceText).toBe("");
  });

  it("merges duplicate lines for the same item", () => {
    const d = billToDraft(
      {
        ...stored,
        items: [
          { item_id: MILK, qty: 1, unit: "packet", price_paise: 3300 },
          { item_id: MILK, qty: 1.5, unit: "packet", price_paise: null },
        ],
      },
      TODAY,
      YESTERDAY,
    );
    expect(d.lines).toHaveLength(1);
    expect(d.lines[0].qty).toBe(2.5);
    expect(d.lines[0].priceText).toBe("33");
  });

  it("falls back to UPI for an unknown payment mode", () => {
    expect(billToDraft({ ...stored, payment_mode: "cheque" }, TODAY, YESTERDAY).paymentMode).toBe(
      "upi",
    );
  });
});
