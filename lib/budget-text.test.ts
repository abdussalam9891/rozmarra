import { describe, expect, it } from "vitest";
import { budgetStatus } from "./budget";
import { budgetLine } from "./budget-text";
import { getDict } from "./i18n";

const at = (amount: number, spent: number, today = "2026-12-14") =>
  budgetStatus({ amountPaise: amount, spentPaise: spent, month: today.slice(0, 7), today });

describe("budgetLine", () => {
  it("under: left and per day, in each language", () => {
    // ₹20,000 − ₹18,760 = ₹1,240 over 18 days → ₹68 a day
    const s = at(2_000_000, 1_876_000);
    expect(budgetLine(getDict("hinglish"), s)).toEqual({ text: "₹1,240 bacha · roz ₹68 tak", over: false });
    expect(budgetLine(getDict("english"), s).text).toBe("₹1,240 left · ₹68 a day");
    expect(budgetLine(getDict("hindi"), s).text).toBe("₹1,240 बचा · रोज़ ₹68 तक");
  });

  it("over: how far, and nothing per day", () => {
    expect(budgetLine(getDict("hinglish"), at(2_000_000, 2_034_000))).toEqual({ text: "₹340 upar", over: true });
  });

  it("under ₹1 a day, or exactly spent: only what is left", () => {
    expect(budgetLine(getDict("hinglish"), at(2_000_000, 2_000_000)).text).toBe("₹0 bacha");
    expect(budgetLine(getDict("hinglish"), at(1_000_000, 999_950, "2026-12-01")).text).toBe("₹0.50 bacha");
  });
});
