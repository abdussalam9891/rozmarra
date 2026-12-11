/** The editable preview cards of "Likh ke daalo": parsed items in, ordinary bills out. */
import type { AddCategory } from "@/lib/add-data";
import { parseAmount, type AmountResult, type PaymentMode } from "@/lib/bill-draft";
import type { ISODate } from "@/lib/dates";
import { paiseToInputValue } from "@/lib/money";
import type { SaveBillInput } from "@/lib/validation/bills";
import type { CategoryKey } from "./categories";
import type { ParsedItem } from "./types";

export type Card = {
  /** The bill's id, made once, so a retried save can't add it twice. */
  id: string;
  item: string;
  amountText: string;
  categoryId: string;
  date: ISODate;
  payment: PaymentMode;
  /** The text said how it was paid: shown on the card. Otherwise it's the form's default. */
  paymentSaid: boolean;
};

/** This home's category for a key: the built-in one, else "Other", else the first. */
export function categoryFor(key: CategoryKey, categories: AddCategory[]): AddCategory | undefined {
  return categories.find((c) => c.key === key) ?? categories.find((c) => c.isOther) ?? categories[0];
}

export function toCards(items: ParsedItem[], categories: AddCategory[], newId: () => string): Card[] {
  return items.map((it) => ({
    id: newId(),
    // The quantity stays visible (and searchable) with the name: "aloo (2 kilo)".
    item: it.qty && it.item ? `${it.item} (${it.qty})` : it.item,
    amountText: it.amount_paise === null ? "" : paiseToInputValue(it.amount_paise),
    categoryId: categoryFor(it.category, categories)?.id ?? "",
    date: it.date,
    payment: it.payment ?? "upi",
    paymentSaid: it.payment !== undefined,
  }));
}

export function cardAmount(card: Card): AmountResult {
  const amount = parseAmount(card.amountText);
  return amount.paise === null && amount.error === null ? { paise: null, error: "amountMissing" } : amount;
}

/** For the line above the cards. A card without an amount counts as one, but adds nothing. */
export function cardsTotal(cards: Card[]): { count: number; paise: number } {
  return { count: cards.length, paise: cards.reduce((n, c) => n + (cardAmount(c).paise ?? 0), 0) };
}

/** One bill per card, for the same save path as the form. Null while an amount is wrong. */
export function cardsToBills(cards: Card[]): SaveBillInput[] | null {
  const bills: SaveBillInput[] = [];
  for (const card of cards) {
    const { paise } = cardAmount(card);
    if (paise === null) return null;
    bills.push({
      id: card.id,
      spentOn: card.date,
      totalPaise: paise,
      categoryId: card.categoryId,
      paymentMode: card.payment,
      note: card.item.trim() || null,
      items: [],
    });
  }
  return bills;
}
