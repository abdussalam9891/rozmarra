/** Rules first, AI only for what they can't fully read. Used by the route and the evals. */
import type { ISODate } from "@/lib/dates";
import { parseWithRules, type RulesResult } from "./rules";
import { MAX_ITEMS, type ParsedItems, type ParseResult } from "./types";

/** What the rules alone give, with lone amounts kept as cards that still need a name. */
export function rulesOnly(rules: RulesResult, today: ISODate): ParseResult {
  const loose: ParsedItems = rules.looseAmounts.map((amount_paise) => ({
    item: "",
    amount_paise,
    category: "other",
    date: today,
    source: "rules",
  }));
  return {
    items: [...rules.items, ...loose].slice(0, MAX_ITEMS),
    failed: rules.items.length === 0 || loose.length > 0,
  };
}

export async function parsePipeline(
  text: string,
  today: ISODate,
  askAi: () => Promise<ParsedItems>,
): Promise<ParseResult> {
  const rules = parseWithRules(text, today);
  if (rules.complete) return { items: rules.items, failed: false };
  // Nothing typed: nothing to ask about.
  if (text.trim() === "") return { items: [], failed: true };
  const items = await askAi();
  return items.length > 0 ? { items, failed: false } : { ...rulesOnly(rules, today), failed: true };
}
