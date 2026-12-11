/**
 * Short keys for the built-in categories, used by the parser and the AI, so
 * neither ever sees (or invents) a database id.
 */
export const CATEGORY_NAMES = {
  groceries: "Ration / Groceries",
  dairy: "Doodh & Dairy",
  vegetables: "Sabzi & Fruits",
  eating_out: "Bahar Khana / Delivery",
  bills: "Bills (Bijli, Phone, Net)",
  travel: "Travel / Petrol",
  shopping: "Shopping",
  health: "Health",
  education: "Education",
  rent: "Rent / EMI",
  other: "Other",
} as const;

export type CategoryKey = keyof typeof CATEGORY_NAMES;

export const CATEGORY_KEYS = Object.keys(CATEGORY_NAMES) as [CategoryKey, ...CategoryKey[]];

/** The key of a built-in category by its stored name; null for a home's own categories. */
export function categoryKey(storedName: string): CategoryKey | null {
  return CATEGORY_KEYS.find((k) => CATEGORY_NAMES[k] === storedName) ?? null;
}
