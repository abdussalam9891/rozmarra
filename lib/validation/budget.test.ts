import { describe, expect, it } from "vitest";
import { setBudgetSchema } from "./budget";

const parse = (amount: string | null, includeFixed = false) => setBudgetSchema.safeParse({ amount, includeFixed });
const code = (amount: string | null) => {
  const res = parse(amount);
  return res.success ? null : res.error.issues[0].message;
};

describe("setBudgetSchema", () => {
  it("turns typed rupees into paise", () => {
    expect(parse("20000").data).toEqual({ amount: 2_000_000, includeFixed: false });
    expect(parse("₹20,000", true).data).toEqual({ amount: 2_000_000, includeFixed: true });
    expect(parse("1500.50").data?.amount).toBe(150_050);
  });

  it("null switches the budget off", () => {
    expect(parse(null).data).toEqual({ amount: null, includeFixed: false });
  });

  it("refuses empty, zero and bad amounts with error codes", () => {
    expect(code("")).toBe("amountRequired");
    expect(code("  ")).toBe("amountRequired");
    expect(code("0")).toBe("amountZero");
    expect(code("abc")).toBe("amountFormat");
    expect(code("-500")).toBe("amountFormat");
    expect(code("10.555")).toBe("amountFormat");
    expect(code("1".repeat(21))).toBe("amountFormat");
  });

  it("refuses anything but a boolean for includeFixed", () => {
    expect(setBudgetSchema.safeParse({ amount: "100", includeFixed: "yes" }).success).toBe(false);
  });
});
