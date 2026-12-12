/** The editable preview cards of "Likh ke daalo": parsed bills in, ordinary bills out. */
import type { AddCategory, AddItem } from "@/lib/add-data";
import { MAX_QTY, parseAmount, type AmountResult, type PaymentMode, type Unit } from "@/lib/bill-draft";
import type { ISODate } from "@/lib/dates";
import { paiseToInputValue } from "@/lib/money";
import type { SaveBillInput } from "@/lib/validation/bills";
import type { CategoryKey } from "./categories";
import type { ParsedBill } from "./group";

/** One thing inside a grouped card. */
export type CardLine = {
  id: string;
  name: string;
  /** As written ("2 kilo"). */
  qty?: string;
  /** "" = no price. */
  priceText: string;
};

export type Card = {
  /** The bill's id, made once, so a retried save can't add it twice. */
  id: string;
  /** A single expense's name. Unused while the card has lines. */
  item: string;
  /** The bill's amount, typed. With lines, only used while none of them has a price. */
  amountText: string;
  categoryId: string;
  date: ISODate;
  /** As typed, else the form's default. */
  payment: PaymentMode;
  /** Two or more: one bill with these items in it. Empty: a single expense. */
  lines: CardLine[];
  /** Some prices are missing, and the person said the others' sum is the bill. */
  sumAccepted: boolean;
};

/** What stops a card from being saved, and which thing to name in the message. */
export type CardProblem = { kind: "need" | "fix" | "unsure"; name: string };

/** This home's category for a key: the built-in one, else "Other", else the first. */
export function categoryFor(key: CategoryKey, categories: AddCategory[]): AddCategory | undefined {
  return categories.find((c) => c.key === key) ?? categories.find((c) => c.isOther) ?? categories[0];
}

const withQty = (name: string, qty?: string) => (qty && name ? `${name} (${qty})` : name);

export function toCards(bills: ParsedBill[], categories: AddCategory[], newId: () => string): Card[] {
  return bills.map((bill) => {
    const base = {
      id: newId(),
      categoryId: categoryFor(bill.category, categories)?.id ?? "",
      date: bill.date,
      payment: bill.payment,
      sumAccepted: false,
    };
    const money = (p: number | null) => (p === null ? "" : paiseToInputValue(p));
    if (bill.lines.length === 1) {
      const [line] = bill.lines;
      // The quantity stays visible (and searchable) with the name: "aloo (2 kilo)".
      return { ...base, item: withQty(line.item, line.qty), amountText: money(line.amount_paise), lines: [] };
    }
    return {
      ...base,
      item: "",
      amountText: money(bill.shared_paise),
      lines: bill.lines.map((l) => ({ id: newId(), name: l.item, ...(l.qty ? { qty: l.qty } : {}), priceText: money(l.amount_paise) })),
    };
  });
}

export const isGrouped = (card: Card) => card.lines.length >= 2;

const capital = (s: string) => s.charAt(0).toLocaleUpperCase() + s.slice(1);

/** "Hari mirch, Dhaniya, Matar" for a grouped card, else the name as typed. */
export function cardTitle(card: Card): string {
  if (!isGrouped(card)) return card.item;
  return card.lines
    .map((l) => capital(l.name.trim()))
    .filter(Boolean)
    .join(", ");
}

/** The lines are priced one by one (at least one has a price): the bill is their sum. */
export const pricedByLines = (card: Card) => isGrouped(card) && card.lines.some((l) => l.priceText.trim() !== "");

/** Lines without a price, on a card whose other lines have one. */
export const unpricedLines = (card: Card) =>
  pricedByLines(card) ? card.lines.filter((l) => l.priceText.trim() === "") : [];

const typed = (text: string): AmountResult => {
  const amount = parseAmount(text);
  return amount.paise === null && amount.error === null ? { paise: null, error: "amountMissing" } : amount;
};

/** The card's amount. With priced lines it is their sum, missing prices counting as nothing. */
export function cardAmount(card: Card): AmountResult {
  if (!pricedByLines(card)) return typed(card.amountText);
  let paise = 0;
  for (const line of card.lines) {
    if (line.priceText.trim() === "") continue;
    const price = parseAmount(line.priceText);
    if (price.paise === null) return { paise: null, error: price.error ?? "amountFormat" };
    paise += price.paise;
  }
  return { paise, error: null };
}

/** Null when the card can be saved. */
export function cardProblem(card: Card): CardProblem | null {
  if (!pricedByLines(card)) {
    const { error } = typed(card.amountText);
    if (error === null) return null;
    return { kind: card.amountText.trim() === "" ? "need" : "fix", name: cardTitle(card).trim() };
  }
  const bad = card.lines.find((l) => l.priceText.trim() !== "" && parseAmount(l.priceText).paise === null);
  if (bad) return { kind: "fix", name: bad.name.trim() };
  const missing = unpricedLines(card);
  if (missing.length > 0 && !card.sumAccepted) return { kind: "unsure", name: missing[0].name.trim() };
  return null;
}

/** For the line above the cards. A card without an amount counts as one, but adds nothing. */
export function cardsTotal(cards: Card[]): { count: number; paise: number } {
  return { count: cards.length, paise: cards.reduce((n, c) => n + (cardAmount(c).paise ?? 0), 0) };
}

/** "Alag karo": every line becomes its own card again. A shared amount can't be split, so each asks. */
export function splitCard(card: Card, newId: () => string): Card[] {
  if (!isGrouped(card)) return [card];
  return card.lines.map((l, i) => ({
    ...card,
    // The first keeps the id: nothing was saved, but a stable key keeps the list calm.
    id: i === 0 ? card.id : newId(),
    item: withQty(l.name, l.qty),
    amountText: l.priceText,
    lines: [],
    sumAccepted: false,
  }));
}

/** Takes one line out. With one left, the card is a single expense again. */
export function removeLine(card: Card, lineId: string): Card {
  const lines = card.lines.filter((l) => l.id !== lineId);
  if (lines.length >= 2) return { ...card, lines };
  const [last] = lines;
  if (!last) return { ...card, lines: [] };
  return {
    ...card,
    item: withQty(last.name, last.qty),
    // Its own price if the lines had prices, else the shared amount (now its alone).
    amountText: pricedByLines(card) ? last.priceText : card.amountText,
    lines: [],
    sumAccepted: false,
  };
}

const UNIT_WORDS: [RegExp, Unit][] = [
  [/^(kilo|kg|kgs|kilogram)s?$/, "kg"],
  [/^(g|gm|gms|gram|grams)$/, "g"],
  [/^(l|ltr|litre|liter|litres|liters)$/, "l"],
  [/^ml$/, "ml"],
  [/^(packet|packets|pkt|pkts|pack)$/, "packet"],
  [/^(dozen|darjan)$/, "dozen"],
];
const QTY_WORDS: Record<string, number> = { aadha: 0.5, adha: 0.5, dhai: 2.5, dedh: 1.5, ek: 1, do: 2, teen: 3, char: 4, paanch: 5 };

/** "2 kilo" → 2 kg, "aadha kilo" → 0.5 kg. Anything else: 1 of the item's own unit. */
export function qtyFor(text: string | undefined, unit: Unit): { qty: number; unit: Unit } {
  const [n, u] = (text ?? "").toLowerCase().trim().split(/\s+/);
  const qty = QTY_WORDS[n] ?? Number(n);
  const found = UNIT_WORDS.find(([re]) => re.test(u ?? ""))?.[1];
  if (!Number.isFinite(qty) || qty <= 0 || qty > MAX_QTY || Math.round(qty * 100) !== qty * 100) return { qty: 1, unit };
  return { qty, unit: found ?? (u === undefined ? "pcs" : unit) };
}

const norm = (s: string) => s.normalize("NFC").trim().toLowerCase();

/** The space's item with this name (or one of its names in another language). */
export function findItem(items: AddItem[], name: string): AddItem | undefined {
  const n = norm(name);
  if (!n) return undefined;
  return items.find((i) => !i.isOther && (norm(i.name) === n || i.aliases?.some((a) => norm(a) === n)));
}

/** Names in grouped cards that aren't items of this space yet. One per name. */
export function unknownNames(cards: Card[], items: AddItem[]): { name: string; categoryId: string }[] {
  const seen = new Set<string>();
  const out: { name: string; categoryId: string }[] = [];
  for (const card of cards.filter(isGrouped)) {
    for (const l of card.lines) {
      const name = l.name.replace(/\s+/g, " ").trim();
      const key = norm(name);
      if (!name || name.length > 60 || seen.has(key) || findItem(items, name)) continue;
      seen.add(key);
      // Written like the built-in ones ("Bread"), so History reads "Hari mirch, Dhaniya +1".
      out.push({ name: capital(name), categoryId: card.categoryId });
    }
  }
  return out;
}

/**
 * One bill per card, for the same save path as the form. Null while a card has a problem.
 * A grouped card saves its lines as the bill's items; if one of them isn't an item of the
 * space (offline, so it couldn't be made), the bill keeps its amount and lists them in the note.
 */
export function cardsToBills(cards: Card[], items: AddItem[] = []): SaveBillInput[] | null {
  if (cards.some((c) => cardProblem(c) !== null)) return null;
  return cards.map((card) => {
    const totalPaise = cardAmount(card).paise!;
    const base = { id: card.id, spentOn: card.date, totalPaise, categoryId: card.categoryId, paymentMode: card.payment };
    if (!isGrouped(card)) return { ...base, note: card.item.trim() || null, items: [] };

    const found = card.lines.map((l) => findItem(items, l.name));
    if (found.some((f) => !f)) {
      const note = card.lines.map((l) => withQty(l.name.trim(), l.qty)).join(", ");
      return { ...base, note: note.slice(0, 200), items: [] };
    }
    const byLines = pricedByLines(card);
    const lines: SaveBillInput["items"] = [];
    card.lines.forEach((l, i) => {
      const item = found[i]!;
      const { qty, unit } = qtyFor(l.qty, item.unit);
      const pricePaise = byLines ? parseAmount(l.priceText).paise : null;
      // The same item twice ("aloo 20, aloo 30"): one line, as the form would have it.
      const same = lines.find((x) => x.itemId === item.id);
      if (!same) return void lines.push({ itemId: item.id, qty, unit, pricePaise });
      if (same.unit === unit) same.qty = Math.min(MAX_QTY, Math.round((same.qty + qty) * 100) / 100);
      same.pricePaise = same.pricePaise === null || pricePaise === null ? null : same.pricePaise + pricePaise;
    });
    return { ...base, note: null, items: lines };
  });
}
