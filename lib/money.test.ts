import { describe, expect, it } from "vitest";
import {
  groupAmountInput,
  MAX_PAISE,
  formatINR,
  isValidPaise,
  paiseToDecimal,
  paiseToInputValue,
  parseRupeesToPaise,
  percentChange,
  sumPaise,
  toPaise,
} from "./money";

describe("parseRupeesToPaise", () => {
  it.each([
    ["70", 7000],
    ["0", 0],
    ["70.5", 7050],
    ["70.50", 7050],
    ["70.05", 7005],
    ["70.", 7000],
    [".5", 50],
    ["₹1,200.75", 120075],
    [" 99 ", 9900],
    ["1,00,000", 10000000],
  ])("%s → %d paise", (input, expected) => {
    expect(parseRupeesToPaise(input)).toBe(expected);
  });

  it("avoids float errors (0.1 + 0.2 style)", () => {
    expect(parseRupeesToPaise("0.29")).toBe(29);
    expect(parseRupeesToPaise("19.99")).toBe(1999);
    expect(parseRupeesToPaise("1.15")).toBe(115);
    expect(parseRupeesToPaise("4.35")).toBe(435);
  });

  it.each(["", " ", ".", "abc", "-70", "70.555", "1.2.3", "70rs", "1e3"])(
    "rejects %j",
    (input) => {
      expect(parseRupeesToPaise(input)).toBeNull();
    },
  );

  it("rejects amounts above MAX_PAISE", () => {
    expect(parseRupeesToPaise(String(MAX_PAISE / 100))).toBe(MAX_PAISE);
    expect(parseRupeesToPaise(String(MAX_PAISE / 100 + 1))).toBeNull();
    expect(parseRupeesToPaise("99999999999999999999")).toBeNull();
  });
});

describe("toPaise / isValidPaise", () => {
  it("normalises number, bigint and string", () => {
    expect(toPaise(7000)).toBe(7000);
    expect(toPaise(7000n)).toBe(7000);
    expect(toPaise("7000")).toBe(7000);
  });

  it("throws on non-integers", () => {
    expect(() => toPaise(70.5)).toThrow();
    expect(() => toPaise("abc")).toThrow();
    expect(() => toPaise(Number.NaN)).toThrow();
  });

  it("validates paise", () => {
    expect(isValidPaise(7000)).toBe(true);
    expect(isValidPaise(0)).toBe(true);
    expect(isValidPaise(-1)).toBe(false);
    expect(isValidPaise(1.5)).toBe(false);
    expect(isValidPaise("7000")).toBe(false);
    expect(isValidPaise(MAX_PAISE + 1)).toBe(false);
  });
});

describe("formatINR", () => {
  it("formats whole rupees without paise", () => {
    expect(formatINR(7000)).toBe("₹70");
    expect(formatINR(0)).toBe("₹0");
  });

  it("shows paise when non-zero", () => {
    expect(formatINR(7050)).toBe("₹70.50");
    expect(formatINR(5)).toBe("₹0.05");
  });

  it("uses Indian lakh/crore grouping", () => {
    expect(formatINR(112000)).toBe("₹1,120");
    expect(formatINR(123456700)).toBe("₹12,34,567");
    expect(formatINR(1234567890)).toBe("₹1,23,45,678.90");
  });

  it("handles negatives, bigint and strings", () => {
    expect(formatINR(-7000)).toBe("-₹70");
    expect(formatINR(620000n)).toBe("₹6,200");
    expect(formatINR("34000")).toBe("₹340");
  });

  it("can always show paise", () => {
    expect(formatINR(7000, { alwaysShowPaise: true })).toBe("₹70.00");
  });
});

describe("paiseToInputValue", () => {
  it("round-trips with parseRupeesToPaise", () => {
    for (const p of [0, 5, 7000, 7050, 7005, 123456789]) {
      expect(parseRupeesToPaise(paiseToInputValue(p))).toBe(p);
    }
    expect(paiseToInputValue(7000)).toBe("70");
    expect(paiseToInputValue(7050)).toBe("70.50");
  });
});

describe("sumPaise", () => {
  it("sums exactly and skips nulls", () => {
    expect(sumPaise([10, 20, null, undefined, "30", 40n])).toBe(100);
    expect(sumPaise([])).toBe(0);
  });
});

describe("percentChange", () => {
  it("computes whole-number % change", () => {
    expect(percentChange(118, 100)).toBe(18);
    expect(percentChange(50, 100)).toBe(-50);
    expect(percentChange(100, 100)).toBe(0);
  });

  it("returns null without a previous amount", () => {
    expect(percentChange(100, 0)).toBeNull();
  });
});

describe("paiseToDecimal", () => {
  it.each([
    [7000, "70.00"],
    [7050, "70.50"],
    [5, "0.05"],
    [0, "0.00"],
    [123456700, "1234567.00"],
    ["999", "9.99"],
  ])("%s → %s", (paise, expected) => {
    expect(paiseToDecimal(paise)).toBe(expected);
  });
});

describe("groupAmountInput", () => {
  it("groups the whole part the Indian way as you type", () => {
    expect(groupAmountInput("")).toBe("");
    expect(groupAmountInput("7")).toBe("7");
    expect(groupAmountInput("999")).toBe("999");
    expect(groupAmountInput("1245")).toBe("1,245");
    expect(groupAmountInput("124500")).toBe("1,24,500");
    expect(groupAmountInput("12345678")).toBe("1,23,45,678");
  });

  it("keeps the decimal part as typed, including a trailing dot", () => {
    expect(groupAmountInput("1245.")).toBe("1,245.");
    expect(groupAmountInput("1245.5")).toBe("1,245.5");
    expect(groupAmountInput(".5")).toBe(".5");
  });

  it("regroups typed commas and leaves anything else alone", () => {
    expect(groupAmountInput("12,45,00")).toBe("1,24,500");
    expect(groupAmountInput("12a")).toBe("12a");
    expect(groupAmountInput("1.2.3")).toBe("1.2.3");
  });
});
