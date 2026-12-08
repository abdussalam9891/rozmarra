import { describe, expect, it } from "vitest";
import { createItemSchema, saveBillSchema, type SaveBillInput } from "./bills";

// 2026-12-08 10:00 IST
const NOW = new Date("2026-12-08T04:30:00Z");
const schema = saveBillSchema(NOW);

const ITEM = "11111111-1111-4111-8111-111111111111";
const base: SaveBillInput = {
  id: "33333333-3333-4333-8333-333333333333",
  spentOn: "2026-12-08",
  totalPaise: 7000,
  categoryId: "22222222-2222-4222-8222-222222222222",
  paymentMode: "upi",
  note: null,
  items: [],
};

describe("saveBillSchema", () => {
  it("accepts the fast path", () => {
    expect(schema.safeParse(base).success).toBe(true);
  });

  it("normalises a blank note to null", () => {
    expect(schema.parse({ ...base, note: "   " }).note).toBeNull();
    expect(schema.parse({ ...base, note: " doodh " }).note).toBe("doodh");
  });

  it("rejects floats, zero and negative totals", () => {
    expect(schema.safeParse({ ...base, totalPaise: 70.5 }).success).toBe(false);
    expect(schema.safeParse({ ...base, totalPaise: 0 }).success).toBe(false);
    expect(schema.safeParse({ ...base, totalPaise: -100 }).success).toBe(false);
  });

  it("rejects dates more than a day in the future, and junk dates", () => {
    expect(schema.safeParse({ ...base, spentOn: "2026-12-09" }).success).toBe(true);
    expect(schema.safeParse({ ...base, spentOn: "2026-12-10" }).success).toBe(false);
    expect(schema.safeParse({ ...base, spentOn: "2026-02-30" }).success).toBe(false);
    expect(schema.safeParse({ ...base, spentOn: "1999-12-31" }).success).toBe(false);
  });

  it("needs a total when there are no items", () => {
    expect(schema.safeParse({ ...base, totalPaise: null }).success).toBe(false);
  });

  it("allows price missing only when no item has a price", () => {
    const unpriced = { itemId: ITEM, qty: 1, unit: "packet" as const, pricePaise: null };
    expect(schema.safeParse({ ...base, totalPaise: null, items: [unpriced] }).success).toBe(true);
    expect(
      schema.safeParse({ ...base, totalPaise: null, items: [{ ...unpriced, pricePaise: 3500 }] })
        .success,
    ).toBe(false);
  });

  it("validates item lines", () => {
    const ok = { itemId: ITEM, qty: 1.5, unit: "kg" as const, pricePaise: 6000 };
    expect(schema.safeParse({ ...base, items: [ok] }).success).toBe(true);
    expect(schema.safeParse({ ...base, items: [{ ...ok, qty: 0 }] }).success).toBe(false);
    expect(schema.safeParse({ ...base, items: [{ ...ok, qty: 1.234 }] }).success).toBe(false);
    expect(schema.safeParse({ ...base, items: [{ ...ok, unit: "box" }] }).success).toBe(false);
    expect(schema.safeParse({ ...base, items: [{ ...ok, pricePaise: 1.5 }] }).success).toBe(false);
  });

  it("does not accept a space_id from the client", () => {
    const parsed = schema.parse({ ...base, spaceId: "x" } as SaveBillInput);
    expect(parsed).not.toHaveProperty("spaceId");
  });
});

describe("createItemSchema", () => {
  it("cleans the name", () => {
    expect(createItemSchema.parse({ name: "  Kurkure   masala ", categoryId: null }).name).toBe(
      "Kurkure masala",
    );
    expect(createItemSchema.safeParse({ name: "  ", categoryId: null }).success).toBe(false);
  });
});
