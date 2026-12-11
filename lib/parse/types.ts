import type { PaymentMode } from "@/lib/bill-draft";
import type { ISODate } from "@/lib/dates";
import type { CategoryKey } from "./categories";

export const MAX_TEXT = 500;
export const MAX_ITEMS = 20;
/** ₹10,00,000 */
export const MAX_ITEM_PAISE = 100_000_000;
/** How far back a typed date may go. */
export const MAX_DAYS_BACK = 60;

/** One expense understood from "Likh ke daalo". */
export type ParsedItem = {
  /** "" when only an amount was understood. */
  item: string;
  amount_paise: number;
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
};
