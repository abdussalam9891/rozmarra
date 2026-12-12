/**
 * "hari mirch dhaniya matar" is one trip to the sabziwala, not three bills. Parsed items
 * with the same category, day and payment become ONE bill with the items inside it.
 */
import type { PaymentMode } from "@/lib/bill-draft";
import type { ISODate } from "@/lib/dates";
import type { CategoryKey } from "./categories";
import type { ParsedItem } from "./types";

export type ParsedLine = { item: string; qty?: string; amount_paise: number | null };

export type ParsedBill = {
  lines: ParsedLine[];
  /** One amount written for all the lines together ("hari mirch dhaniya matar 60"). The lines then have none. */
  shared_paise: number | null;
  category: CategoryKey;
  date: ISODate;
  payment: PaymentMode;
};

/** What a payment not written in the text becomes: the form's default. */
export const DEFAULT_PAYMENT: PaymentMode = "upi";

/** "hari mirch, dhaniya, matar": several things under one amount. */
export function listedNames(item: string): string[] {
  const names = item
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  return names.length >= 2 ? names : [item];
}

/**
 * The bill's amount as the parse has it: the shared amount, else the sum of the
 * prices that are known (some may be missing), else null (none written at all).
 */
export function parsedBillTotal(bill: ParsedBill): number | null {
  if (bill.shared_paise !== null) return bill.shared_paise;
  const priced = bill.lines.filter((l) => l.amount_paise !== null);
  return priced.length === 0 ? null : priced.reduce((n, l) => n + l.amount_paise!, 0);
}

/**
 * Groups in the order written: each bill sits where its first item was.
 * Not grouped: "Other" (chacha ko 500 and maid ko 2000 are different things),
 * an amount without a name, and a list that already has one amount for all of it.
 */
export function groupItems(items: ParsedItem[]): ParsedBill[] {
  const bills: ParsedBill[] = [];
  const open = new Map<string, ParsedBill>();
  for (const it of items) {
    const payment = it.payment ?? DEFAULT_PAYMENT;
    const names = listedNames(it.item);
    const shared = names.length > 1;
    const bill: ParsedBill = shared
      ? {
          lines: names.map((item) => ({ item, amount_paise: null })),
          shared_paise: it.amount_paise,
          category: it.category,
          date: it.date,
          payment,
        }
      : {
          lines: [{ item: it.item, ...(it.qty ? { qty: it.qty } : {}), amount_paise: it.amount_paise }],
          shared_paise: null,
          category: it.category,
          date: it.date,
          payment,
        };
    const groupable = it.category !== "other" && it.item.trim() !== "" && !(shared && it.amount_paise !== null);
    const key = `${it.category}|${it.date}|${payment}`;
    const into = groupable ? open.get(key) : undefined;
    if (into) {
      into.lines.push(...bill.lines);
      continue;
    }
    bills.push(bill);
    if (groupable) open.set(key, bill);
  }
  return bills;
}
