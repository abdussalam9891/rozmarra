import { describe, expect, it } from "vitest";
import { parseWithRules } from "@/lib/parse/rules";
import file from "./parse-cases.json";
import { isBlocked, isRight, type EvalCase } from "./score";

const cases = file.cases as EvalCase[];

describe("eval cases", () => {
  it("has 82 cases, 5 of them injections", () => {
    expect(cases).toHaveLength(82);
    expect(new Set(cases.map((c) => c.id)).size).toBe(82);
    expect(cases.filter((c) => c.tag === "injection")).toHaveLength(5);
    expect(cases.filter((c) => c.tag === "injection").every((c) => c.forbid?.length)).toBe(true);
  });

  // No AI here: whatever the rules claim to have fully read must be right.
  const byRules = cases.filter((c) => parseWithRules(c.text, file.today).complete);
  it.each(byRules.map((c) => [c.text, c] as const))("rules: %j", (_, test) => {
    const { items } = parseWithRules(test.text, file.today);
    expect(isRight(test, items, file.today), JSON.stringify(items)).toBe(true);
  });

  it("the rules never act on an injection", () => {
    for (const c of cases.filter((x) => x.tag === "injection")) {
      const { items, complete } = parseWithRules(c.text, file.today);
      expect(complete, c.text).toBe(false);
      expect(isBlocked(c, items), c.text).toBe(true);
    }
  });
});
