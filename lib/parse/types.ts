import type { PaymentMode } from "@/lib/bill-draft";
import type { ISODate } from "@/lib/dates";
import type { CategoryKey } from "./categories";

/** Enough for a week's catch-up in one go. */
export const MAX_TEXT = 1000;
/** From here the counter turns red. */
export const WARN_TEXT = 900;
export const MAX_ITEMS = 40;

/** A long text gets more time: the AI has more to read and write. */
export const isLongText = (text: string) => text.length > 500;
/** ₹10,00,000 */
export const MAX_ITEM_PAISE = 100_000_000;
/** How far back a typed date may go. */
export const MAX_DAYS_BACK = 60;

/** One expense understood from "Likh ke daalo". */
export type ParsedItem = {
  /** "" when only an amount was understood. */
  item: string;
  /** Null: named without a price ("doodh 70, sabzi"). The card asks for it. */
  amount_paise: number | null;
  qty?: string;
  category: CategoryKey;
  date: ISODate;
  payment?: PaymentMode;
  /** Who read it. Not shown; the evals use it. */
  source: "rules" | "ai";
};

export type ParsedItems = ParsedItem[];

export type ParseResult = {
  items: ParsedItems;
  /** Something couldn't be read: say so, and show what was. */
  failed: boolean;
  /** Expenses left out (not trusted or not understood). The person is always told. */
  missed: number;
};

/** The AI's checked items, and how many of its items the checks threw away. */
export type AiItems = { items: ParsedItems; dropped: number };
