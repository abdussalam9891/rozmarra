import { describe, expect, it } from "vitest";
import { sumPaise } from "@/lib/money";
import { computeSplit, emptySplit, leavePart, splitProblem, togglePick, typePart, type SplitDraft } from "./split";

const pick = (...ids: string[]) => ids.reduce(togglePick, emptySplit);
const paise = (total: number | null, d: SplitDraft) => computeSplit(total, d).parts.map((p) => p.paise);
const problem = (total: number | null, d: SplitDraft) => splitProblem(computeSplit(total, d));

describe("picking", () => {
  it("keeps the order tapped, and unpicks on a second tap", () => {
    const d = pick("b", "a", "c");
    expect(d.ids).toEqual(["b", "a", "c"]);
    expect(togglePick(d, "a").ids).toEqual(["b", "c"]);
  });

  it("back to one category forgets what was typed", () => {
    const d = togglePick(typePart(pick("a", "b"), "a", "300"), "b");
    expect(d).toEqual({ ids: ["a"], texts: {}, lastTyped: false });
  });
});

describe("auto-fill of the last box", () => {
  it("fills what's left, live, as amounts and the total change", () => {
    let d = pick("a", "b", "c");
    expect(paise(50000, d)).toEqual([null, null, 50000]);
    d = typePart(d, "a", "300");
    expect(paise(50000, d)).toEqual([30000, null, 20000]);
    d = typePart(d, "b", "100");
    expect(paise(50000, d)).toEqual([30000, 10000, 10000]);
    expect(problem(50000, d)).toBeNull();
    expect(paise(60000, d)).toEqual([30000, 10000, 20000]);
  });

  it("moves to the new last box when a category is picked or unpicked", () => {
    const two = typePart(pick("a", "b"), "a", "300");
    expect(paise(50000, togglePick(two, "c"))).toEqual([30000, null, 20000]);
    const three = typePart(togglePick(two, "c"), "b", "100");
    expect(paise(50000, togglePick(three, "c"))).toEqual([30000, 20000]);
  });

  it("stops once the box is typed in, and resumes when it's left empty", () => {
    const base = typePart(pick("a", "b"), "a", "300");
    const typed = typePart(base, "b", "150");
    expect(computeSplit(50000, typed)).toMatchObject({ left: 5000 });
    const cleared = typePart(typed, "b", "");
    expect(paise(50000, cleared)).toEqual([30000, null]);
    expect(paise(50000, leavePart(cleared, "b"))).toEqual([30000, 20000]);
    expect(leavePart(typed, "b")).toBe(typed);
  });

  it("fills nothing without a total, or when the others already use it up", () => {
    const d = typePart(pick("a", "b"), "a", "500");
    expect(paise(null, d)).toEqual([50000, null]);
    expect(paise(50000, d)).toEqual([50000, null]);
    expect(paise(40000, d)).toEqual([50000, null]);
  });
});

describe("exact paise", () => {
  it("₹100 in three: 33.33 + 33.33 + 33.34", () => {
    const d = typePart(typePart(pick("a", "b", "c"), "a", "33.33"), "b", "33.33");
    expect(paise(10000, d)).toEqual([3333, 3333, 3334]);
    expect(problem(10000, d)).toBeNull();
  });

  it("one paisa off blocks saving", () => {
    const d = ["a", "b", "c"].reduce((x, id) => typePart(x, id, "33.33"), pick("a", "b", "c"));
    expect(computeSplit(10000, d).left).toBe(1);
    expect(problem(10000, d)).toEqual({ code: "splitMismatch", id: "c" });
    expect(problem(9999, d)).toBeNull();
  });

  it("has no float drift (0.1 + 0.2), and always adds up to the total", () => {
    expect(problem(30, typePart(typePart(pick("a", "b"), "a", "0.10"), "b", "0.20"))).toBeNull();
    for (const total of [2, 101, 9999, 10001, 1234567]) {
      const parts = paise(total, typePart(pick("a", "b"), "a", "0.01"));
      expect(sumPaise(parts)).toBe(total);
    }
  });
});

describe("what blocks saving", () => {
  it("too little, too much, empty, zero, invalid, no total", () => {
    const a = (text: string) => typePart(pick("a", "b"), "a", text);
    expect(problem(50000, typePart(a("300"), "b", "150"))?.code).toBe("splitMismatch");
    expect(computeSplit(50000, a("600")).left).toBe(-10000);
    expect(problem(50000, a("600"))).toEqual({ code: "splitMismatch", id: "a" });
    expect(problem(50000, pick("a", "b"))).toEqual({ code: "splitAmountMissing", id: "a" });
    expect(problem(50000, a("0"))).toEqual({ code: "splitAmountMissing", id: "a" });
    expect(problem(50000, a("500"))).toEqual({ code: "splitAmountMissing", id: "b" });
    expect(problem(50000, a("12.345"))).toEqual({ code: "splitAmountInvalid", id: "a" });
    expect(problem(null, a("300"))?.code).toBe("amountMissing");
  });
});
