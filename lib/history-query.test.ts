import { describe, expect, it } from "vitest";
import { parseHistoryQuery } from "./history-query";

const params = (q: Record<string, string>) => (key: string) => q[key] ?? null;

describe("parseHistoryQuery", () => {
  const cat = "11111111-1111-4111-8111-111111111111";
  it("knows a link from an Insights bar", () => {
    const r = parseHistoryQuery(params({ category: cat, month: "2026-11", from: "insights" }), [], "2026-12");
    expect(r.filters).toEqual({ month: "2026-11", member: null, category: cat });
    expect(r.fromInsights).toBe(true);
  });
  it("is not from Insights otherwise", () => {
    expect(parseHistoryQuery(params({ category: cat }), [], "2026-12").fromInsights).toBe(false);
    expect(parseHistoryQuery(params({ from: "elsewhere" }), [], "2026-12").fromInsights).toBe(false);
  });
});
