/** Turns the rows behind the Add screen into its props. Shared by the real loader and the demo. */
import type { AddScreenData } from "@/lib/add-data";
import { isUnit, lastPriceKey } from "@/lib/bill-draft";
import { allNames, displayName, type Dict } from "@/lib/i18n";
import { toPaise } from "@/lib/money";
import { OTHER_CATEGORY, OTHER_ITEM } from "@/lib/other";
import { categoryKey } from "@/lib/parse/categories";

/** Columns used from space_categories(). */
export type CategoryRow = { id: string; name: string; emoji: string; is_fixed: boolean };
/** Columns used from space_items(). `image_url` and `category_id` can be null. */
export type ItemRow = {
  id: string;
  name: string;
  emoji: string;
  image_url: string | null;
  default_unit: string;
  category_id: string | null;
};
/** Columns used from the item_last_price view. */
export type LastPriceRow = {
  item_id: string | null;
  unit: string | null;
  unit_price_paise: number | null;
};

export function toAddScreenData(
  t: Dict,
  rows: { categories: CategoryRow[]; items: ItemRow[]; prices: LastPriceRow[] },
): AddScreenData {
  const lastUnitPrices: Record<string, number> = {};
  for (const p of rows.prices) {
    if (p.item_id && p.unit && p.unit_price_paise !== null) {
      lastUnitPrices[lastPriceKey(p.item_id, p.unit)] = toPaise(p.unit_price_paise);
    }
  }

  return {
    categories: rows.categories.map((c) => ({
      id: c.id,
      name: displayName(t, c.name),
      emoji: c.emoji,
      isFixed: c.is_fixed,
      isOther: c.name === OTHER_CATEGORY,
      key: categoryKey(c.name),
    })),
    items: rows.items.map((i) => ({
      id: i.id,
      name: displayName(t, i.name),
      aliases: allNames(i.name),
      emoji: i.emoji,
      imageUrl: i.image_url,
      unit: isUnit(i.default_unit) ? i.default_unit : "pcs",
      categoryId: i.category_id,
      isOther: i.name === OTHER_ITEM,
    })),
    lastUnitPrices,
  };
}
