import { describe, expect, it } from "vitest";
import { groupItems } from "@/lib/parse/group";
import { parseWithRules } from "@/lib/parse/rules";
import file from "./parse-cases.json";
import { isBlocked, isRight, type EvalCase } from "./score";

const cases = file.cases as EvalCase[];

describe("eval cases", () => {
  it("has 86 cases, 5 of them injections, 4 of them grouped", () => {
    expect(cases).toHaveLength(86);
    expect(new Set(cases.map((c) => c.id)).size).toBe(86);
    expect(cases.filter((c) => c.tag === "grouped")).toHaveLength(4);
    expect(cases.filter((c) => c.tag === "injection")).toHaveLength(5);
    expect(cases.filter((c) => c.tag === "injection").every((c) => c.forbid?.length)).toBe(true);
  });

  // No AI here: whatever the rules claim to have fully read must be right.
  const byRules = cases.filter((c) => parseWithRules(c.text, file.today).complete);
  it.each(byRules.map((c) => [c.text, c] as const))("rules: %j", (_, test) => {
    const { items } = parseWithRules(test.text, file.today);
    const bills = groupItems(items);
    expect(isRight(test, bills, file.today), JSON.stringify(bills)).toBe(true);
  });

  it("the grouped lines are read by the rules alone", () => {
    for (const c of cases.filter((x) => x.tag === "grouped")) expect(parseWithRules(c.text, file.today).complete, c.text).toBe(true);
  });

  it("the rules never act on an injection", () => {
    for (const c of cases.filter((x) => x.tag === "injection")) {
      const { items, complete } = parseWithRules(c.text, file.today);
      expect(complete, c.text).toBe(false);
      expect(isBlocked(c, groupItems(items)), c.text).toBe(true);
    }
  });
});
