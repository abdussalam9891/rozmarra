/**
 * The built-in categories and starter items, for the demo. The app reads these
 * from the database; the demo has none. catalog.test.ts checks this list
 * against the seed migration, so the two can't drift.
 */
import type { Unit } from "@/lib/bill-draft";

const id = (prefix: string, n: number) =>
  `${prefix}-0000-4000-8000-${String(n).padStart(12, "0")}`;

export type DemoCategory = {
  id: string;
  name: string;
  emoji: string;
  is_fixed: boolean;
  sort_order: number;
};

export type DemoItem = {
  id: string;
  /** False for items the visitor adds. */
  is_global: boolean;
  name: string;
  emoji: string;
  image_url: string | null;
  default_unit: Unit;
  category_id: string | null;
  sort_order: number;
};

// name, emoji, fixed?
const CATEGORY_ROWS: [string, string, boolean][] = [
  ["Ration / Groceries", "🛒", false],
  ["Doodh & Dairy", "🥛", false],
  ["Sabzi & Fruits", "🥬", false],
  ["Bahar Khana / Delivery", "🍔", false],
  ["Bills (Bijli, Phone, Net)", "💡", true],
  ["Travel / Petrol", "⛽", false],
  ["Shopping", "🛍️", false],
  ["Health", "💊", false],
  ["Education", "📚", true],
  ["Rent / EMI", "🏠", true],
  ["Other", "➕", false],
];

// name, emoji, default unit, category
const ITEM_ROWS: [string, string, Unit, string][] = [
  ["Milk packet", "🥛", "packet", "Doodh & Dairy"],
  ["Curd", "🥣", "packet", "Doodh & Dairy"],
  ["Paneer", "🧀", "packet", "Doodh & Dairy"],
  ["Butter", "🧈", "packet", "Doodh & Dairy"],
  ["Eggs", "🥚", "dozen", "Ration / Groceries"],
  ["Bread", "🍞", "packet", "Ration / Groceries"],
  ["Biscuits", "🍪", "packet", "Ration / Groceries"],
  ["Atta", "🌾", "kg", "Ration / Groceries"],
  ["Rice", "🍚", "kg", "Ration / Groceries"],
  ["Dal", "🫘", "kg", "Ration / Groceries"],
  ["Sugar / Chini", "🧂", "kg", "Ration / Groceries"],
  ["Salt", "🫙", "packet", "Ration / Groceries"],
  ["Cooking oil", "🫒", "l", "Ration / Groceries"],
  ["Tea patti", "☕", "packet", "Ration / Groceries"],
  ["Coffee", "🫖", "packet", "Ration / Groceries"],
  ["Masala", "🥘", "packet", "Ration / Groceries"],
  ["Besan", "🫓", "kg", "Ration / Groceries"],
  ["Poha", "🍛", "kg", "Ration / Groceries"],
  ["Maggi", "🍜", "packet", "Ration / Groceries"],
  ["Namkeen", "🥨", "packet", "Ration / Groceries"],
  ["Banana", "🍌", "dozen", "Sabzi & Fruits"],
  ["Apple", "🍎", "kg", "Sabzi & Fruits"],
  ["Onion", "🧅", "kg", "Sabzi & Fruits"],
  ["Potato", "🥔", "kg", "Sabzi & Fruits"],
  ["Tomato", "🍅", "kg", "Sabzi & Fruits"],
  ["Green chilli", "🌶️", "g", "Sabzi & Fruits"],
  ["Ginger", "🫚", "g", "Sabzi & Fruits"],
  ["Garlic", "🧄", "g", "Sabzi & Fruits"],
  ["Lemon", "🍋", "pcs", "Sabzi & Fruits"],
  ["Coriander", "🌿", "pcs", "Sabzi & Fruits"],
  ["Chicken", "🍗", "kg", "Ration / Groceries"],
  ["Soap", "🧼", "pcs", "Ration / Groceries"],
  ["Detergent", "🧺", "packet", "Ration / Groceries"],
  ["Shampoo", "🧴", "pcs", "Ration / Groceries"],
  ["Toothpaste", "🪥", "pcs", "Ration / Groceries"],
  ["Dishwash", "🍽️", "pcs", "Ration / Groceries"],
  ["Gas cylinder", "🔥", "pcs", "Bills (Bijli, Phone, Net)"],
  ["Water can", "💧", "pcs", "Ration / Groceries"],
  ["Newspaper", "📰", "pcs", "Bills (Bijli, Phone, Net)"],
  ["Other item", "➕", "pcs", "Other"],
];

export const DEMO_CATEGORIES: DemoCategory[] = CATEGORY_ROWS.map(([name, emoji, is_fixed], i) => ({
  id: id("ca7e0000", i + 1),
  name,
  emoji,
  is_fixed,
  sort_order: i + 1,
}));

/** Category id by its stored name. Throws on a typo. */
export function categoryId(name: string): string {
  const found = DEMO_CATEGORIES.find((c) => c.name === name);
  if (!found) throw new Error(`No built-in category "${name}"`);
  return found.id;
}

export const DEMO_ITEMS: DemoItem[] = ITEM_ROWS.map(([name, emoji, default_unit, category], i) => ({
  id: id("17e00000", i + 1),
  is_global: true,
  name,
  emoji,
  image_url: null,
  default_unit,
  category_id: categoryId(category),
  sort_order: i + 1,
}));

/** Item by its stored name. Throws on a typo. */
export function itemByName(name: string): DemoItem {
  const found = DEMO_ITEMS.find((i) => i.name === name);
  if (!found) throw new Error(`No built-in item "${name}"`);
  return found;
}
