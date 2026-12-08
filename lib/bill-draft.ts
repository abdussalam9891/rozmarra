/**
 * Pure logic for the Add screen's draft bill: quantity steps, last-price
 * pre-fill, and reconciling the items total against the bill total.
 * All money is integer paise.
 */
import { parseRupeesToPaise } from "@/lib/money";

export const UNITS = ["pcs", "packet", "kg", "g", "l", "ml", "dozen"] as const;
export type Unit = (typeof UNITS)[number];

export const PAYMENT_MODES = ["upi", "cash", "card", "other"] as const;
export type PaymentMode = (typeof PAYMENT_MODES)[number];

export const PAYMENT_LABELS: Record<PaymentMode, string> = {
  upi: "UPI",
  cash: "Cash",
  card: "Card",
  other: "Other",
};

export const UNIT_LABELS: Record<Unit, string> = {
  pcs: "pc",
  packet: "pkt",
  kg: "kg",
  g: "g",
  l: "L",
  ml: "ml",
  dozen: "dozen",
};

export const MAX_QTY = 9999;

export function isUnit(value: string): value is Unit {
  return (UNITS as readonly string[]).includes(value);
}

/** Stepper increment: 1 for counted units, 0.5 for kg/l, 50 for g/ml. */
export function qtyStep(unit: Unit): number {
  if (unit === "kg" || unit === "l") return 0.5;
  if (unit === "g" || unit === "ml") return 50;
  return 1;
}

/** Quantity a freshly tapped item starts with. */
export function initialQty(unit: Unit): number {
  return unit === "g" || unit === "ml" ? 100 : 1;
}

/** Rounds to 2 decimals (the DB column is numeric(10,2)). Steps of 0.5 are exact in binary. */
function roundQty(qty: number): number {
  return Math.round(qty * 100) / 100;
}

/** qty after pressing + (dir 1) or − (dir -1). Returns 0 when the line should be removed. */
export function stepQty(qty: number, unit: Unit, dir: 1 | -1): number {
  const next = roundQty(qty + dir * qtyStep(unit));
  if (next <= 0) return 0;
  return Math.min(next, MAX_QTY);
}

/** Line price pre-fill: last known unit price × qty, in whole paise. */
export function prefillPrice(unitPricePaise: number | null | undefined, qty: number): number | null {
  if (unitPricePaise === null || unitPricePaise === undefined) return null;
  return Math.round(unitPricePaise * qty);
}

export function lastPriceKey(itemId: string, unit: string): string {
  return `${itemId}:${unit}`;
}

export type DraftLine = {
  itemId: string;
  unit: Unit;
  qty: number;
  /** What's in the price box, as typed (rupees). */
  priceText: string;
  /** True once the user typed a price: stop re-computing it from the last price. */
  priceEdited: boolean;
};

export type LinePriceResult = { paise: number | null; invalid: boolean };

/** Parses a line's price box. Blank means "no price" (allowed). */
export function linePrice(line: Pick<DraftLine, "priceText">): LinePriceResult {
  if (line.priceText.trim() === "") return { paise: null, invalid: false };
  const paise = parseRupeesToPaise(line.priceText);
  return paise === null ? { paise: null, invalid: true } : { paise, invalid: false };
}

export type Reconciliation =
  | { kind: "none" }
  /** Bill total is empty and some items have prices: offer "use items total". */
  | { kind: "use_items_total"; itemsTotal: number }
  /** No bill total, no item prices: will be saved as "price missing". */
  | { kind: "price_missing" }
  /** Bill total given but no item has a price: nothing to compare. */
  | { kind: "unpriced_items"; billTotal: number }
  | { kind: "match"; itemsTotal: number; billTotal: number }
  | { kind: "under"; itemsTotal: number; billTotal: number; unaccounted: number }
  | { kind: "over"; itemsTotal: number; billTotal: number; excess: number };

/** Compares the sum of item prices with the bill total (the bill total is the truth). */
export function reconcile(billTotal: number | null, linePrices: (number | null)[]): Reconciliation {
  if (linePrices.length === 0) return { kind: "none" };
  const priced = linePrices.filter((p): p is number => p !== null);
  const itemsTotal = priced.reduce((a, b) => a + b, 0);

  if (billTotal === null) {
    return priced.length > 0 ? { kind: "use_items_total", itemsTotal } : { kind: "price_missing" };
  }
  if (priced.length === 0) return { kind: "unpriced_items", billTotal };
  if (itemsTotal === billTotal) return { kind: "match", itemsTotal, billTotal };
  if (itemsTotal < billTotal) {
    return { kind: "under", itemsTotal, billTotal, unaccounted: billTotal - itemsTotal };
  }
  return { kind: "over", itemsTotal, billTotal, excess: itemsTotal - billTotal };
}

export type AmountResult = { paise: number | null; error: string | null };

/** Parses the big amount field. Blank is allowed here; validateDraft decides if it's OK. */
export function parseAmount(text: string): AmountResult {
  if (text.trim() === "") return { paise: null, error: null };
  const paise = parseRupeesToPaise(text);
  if (paise === null) return { paise: null, error: "Amount sahi likho, jaise 70 ya 70.50" };
  if (paise === 0) return { paise: null, error: "Amount 0 se zyada hona chahiye" };
  return { paise, error: null };
}

/**
 * Returns the first problem that blocks saving, or null.
 * Order matters: it's the message the user sees.
 */
export function validateDraft(draft: {
  amountText: string;
  categoryId: string | null;
  lines: DraftLine[];
}): string | null {
  const amount = parseAmount(draft.amountText);
  if (amount.error) return amount.error;

  const prices = draft.lines.map(linePrice);
  if (prices.some((p) => p.invalid)) return "Item ka price sahi likho";

  if (amount.paise === null) {
    if (draft.lines.length === 0) return "Kitna kharcha hua? Amount daalo";
    if (prices.some((p) => p.paise !== null)) {
      return "Bill total daalo, ya “Items ka total use karo” dabao";
    }
    // No total, no prices: allowed, saved as price missing.
  }

  if (!draft.categoryId) return "Category chuno";
  return null;
}
