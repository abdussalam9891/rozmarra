/** Rules first, AI only for what they can't fully read. Used by the route and the evals. */
import type { ISODate } from "@/lib/dates";
import { missedAmounts, parseWithRules, type RulesResult } from "./rules";
import { MAX_ITEMS, type AiItems, type ParsedItems, type ParseResult } from "./types";

/** What the rules alone give, with lone amounts kept as cards that still need a name. */
export function rulesOnly(rules: RulesResult, today: ISODate): ParseResult {
  const loose: ParsedItems = rules.looseAmounts.map((amount_paise) => ({
    item: "",
    amount_paise,
    category: "other",
    date: today,
    source: "rules",
  }));
  const all = [...rules.items, ...loose];
  return {
    items: all.slice(0, MAX_ITEMS),
    failed: rules.items.length === 0 || loose.length > 0,
    missed: rules.missed + Math.max(0, all.length - MAX_ITEMS),
  };
}

export async function parsePipeline(
  text: string,
  today: ISODate,
  askAi: () => Promise<AiItems>,
): Promise<ParseResult> {
  const rules = parseWithRules(text, today);
  if (rules.complete) return { items: rules.items, failed: false, missed: 0 };
  // Nothing typed: nothing to ask about.
  if (text.trim() === "") return { items: [], failed: true, missed: 0 };
  const { items, dropped } = await askAi();
  if (items.length === 0) return { ...rulesOnly(rules, today), failed: true };
  // An item without a price has no amount to miss it by, so the ones the rules know are put back.
  const names = items.map((i) => i.item.toLowerCase());
  const forgotten = rules.items.filter(
    (r) =>
      r.amount_paise === null &&
      r.category !== "other" &&
      !r.item.toLowerCase().split(" ").some((w) => names.some((n) => n.includes(w))),
  );
  const all = [...items, ...forgotten];
  // The larger one: a thrown-away item and its amount in the text are the same thing.
  return {
    items: all.slice(0, MAX_ITEMS),
    failed: false,
    missed: Math.max(dropped, missedAmounts(text, items, today)) + Math.max(0, all.length - MAX_ITEMS),
  };
}
