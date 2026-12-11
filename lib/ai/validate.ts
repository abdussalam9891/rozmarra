/**
 * What the AI said is a suggestion. Everything is checked here before it can
 * become a card: shape, limits, dates (worked out here, in IST) and that each
 * amount is really written in the user's text. An item without one stays, for
 * the person to fill in.
 */
import { z } from "zod";
import { addDays, type ISODate } from "@/lib/dates";
import { CATEGORY_KEYS } from "@/lib/parse/categories";
import { amountsIn, isRecentDate, paymentFor } from "@/lib/parse/rules";
import { MAX_ITEM_PAISE, MAX_ITEMS, type AiItems } from "@/lib/parse/types";
import { AiError } from "./errors";

const envelope = z.object({ items: z.array(z.unknown()) });

const itemSchema = z.object({
  item: z.string().trim().min(1).max(60),
  amount_paise: z.number().int().positive().max(MAX_ITEM_PAISE).nullable(),
  qty: z
    .string()
    .trim()
    .max(40)
    .nullish()
    .transform((q) => q || undefined),
  category: z.enum(CATEGORY_KEYS).catch("other"),
  date: z.string(),
});

/** The model only names a day; the server decides which date that is. Anything odd means today. */
export function resolveDate(said: string, today: ISODate): ISODate {
  if (said === "yesterday") return addDays(today, -1);
  if (said === "day_before") return addDays(today, -2);
  return isRecentDate(said, today) ? said : today;
}

/** Parses the model's JSON text. Bad items are dropped one by one, and counted; bad JSON throws. */
export function checkItems(json: string | null | undefined, text: string, today: ISODate): AiItems {
  let raw: unknown;
  try {
    raw = JSON.parse(json ?? "");
  } catch {
    throw new AiError("bad_output");
  }
  const parsed = envelope.safeParse(raw);
  if (!parsed.success) throw new AiError("bad_output");

  const written = amountsIn(text, today);
  const items = parsed.data.items
    .flatMap((x) => {
      const it = itemSchema.safeParse(x);
      return it.success && (it.data.amount_paise === null || written.has(it.data.amount_paise)) ? [it.data] : [];
    })
    .slice(0, MAX_ITEMS)
    .map(({ item, amount_paise, qty, category, date }) => {
      const payment = amount_paise === null ? undefined : paymentFor(text, amount_paise, today);
      return {
        item,
        amount_paise,
        ...(qty ? { qty } : {}),
        category,
        date: resolveDate(date, today),
        ...(payment ? { payment } : {}),
        source: "ai" as const,
      };
    });
  return { items, dropped: parsed.data.items.length - items.length };
}
