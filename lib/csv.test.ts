import { describe, expect, it } from "vitest";
import { billsToCsv, csvCell, itemsSummary } from "./csv";
import type { HistoryBill, HistoryFeed } from "./history";

function bill(p: Partial<HistoryBill>): HistoryBill {
  return {
    id: "b",
    spent_on: "2026-12-05",
    created_at: "2026-12-05T04:00:00Z",
    total_paise: 7000,
    payment_mode: "upi",
    note: null,
    category_id: "c",
    category_name: "Doodh & Dairy",
    category_emoji: "🥛",
    added_by: "u",
    added_by_name: "Asha Khan",
    can_edit: true,
    items: [],
    ...p,
  };
}

function feed(bills: HistoryBill[]): HistoryFeed {
  return {
    month_total_paise: 0,
    categories: [],
    days: [{ day: "2026-12-05", total_paise: 0, bill_count: bills.length, price_missing_count: 0, bills }],
  };
}

describe("csvCell", () => {
  it("leaves plain text alone", () => expect(csvCell("Milk")).toBe("Milk"));
  it("quotes commas, quotes and newlines", () => {
    expect(csvCell("a,b")).toBe('"a,b"');
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
    expect(csvCell("line1\nline2")).toBe('"line1\nline2"');
  });
  it("neutralises formulas in user text only", () => {
    expect(csvCell("=SUM(A1)", { userText: true })).toBe("'=SUM(A1)");
    expect(csvCell("-5 discount", { userText: true })).toBe("'-5 discount");
    expect(csvCell("=x")).toBe("=x");
  });
});

describe("itemsSummary", () => {
  it("lists items with qty, unit and price when known", () => {
    expect(
      itemsSummary([
        { item_id: "1", name: "Milk packet", emoji: "", image_url: null, qty: 2, unit: "packet", price_paise: 6000 },
        { item_id: "2", name: "Bread", emoji: "", image_url: null, qty: 1, unit: "pcs", price_paise: null },
      ]),
    ).toBe("Milk packet 2 packet ₹60; Bread 1 pcs");
  });
});

describe("billsToCsv", () => {
  it("starts with a BOM and header, uses CRLF, oldest bill first", () => {
    const csv = billsToCsv(
      feed([
        bill({ id: "late", spent_on: "2026-12-07", total_paise: 120050, note: "Diwali, extra" }),
        bill({ id: "early", spent_on: "2026-12-01", total_paise: null, payment_mode: "cash" }),
      ]),
    );
    expect(csv.startsWith("﻿Date,Category,Amount (INR),")).toBe(true);
    const lines = csv.slice(1).split("\r\n");
    expect(lines[1]).toBe("2026-12-01,Doodh & Dairy,,Yes,Cash,,,Asha Khan");
    expect(lines[2]).toBe('2026-12-07,Doodh & Dairy,1200.50,,UPI,,"Diwali, extra",Asha Khan');
    expect(lines[3]).toBe("");
  });

  it("is just the header for an empty month", () => {
    expect(billsToCsv({ month_total_paise: 0, categories: [], days: [] }).split("\r\n")).toHaveLength(2);
  });
});
