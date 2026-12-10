import { todayIST } from "@/lib/dates";
import { isUnit, lastPriceKey, type Unit } from "@/lib/bill-draft";
import { allNames, displayName } from "@/lib/i18n";
import { getT } from "@/lib/i18n/server";
import { toPaise } from "@/lib/money";
import { createClient } from "@/lib/supabase/server";

export type AddCategory = {
  id: string;
  name: string;
  emoji: string;
  isFixed: boolean;
};

export type AddItem = {
  id: string;
  name: string;
  /** Built-in items: the same item's name in the other languages, for search. */
  aliases?: string[];
  emoji: string;
  imageUrl: string | null;
  unit: Unit;
  categoryId: string | null;
};

export type AddScreenData = {
  /** Most-used first for this space (last 90 days), then default order. */
  categories: AddCategory[];
  /** Most-bought first for this space, then starter order. */
  items: AddItem[];
  /** "itemId:unit" → last known price for ONE unit, in paise. */
  lastUnitPrices: Record<string, number>;
};

/** Everything the Add screen needs, in parallel. All queries run under the caller's RLS. */
export async function getAddScreenData(spaceId: string): Promise<AddScreenData> {
  const [supabase, t] = await Promise.all([createClient(), getT()]);

  const [cats, items, prices] = await Promise.all([
    supabase.rpc("space_categories", { p_space_id: spaceId }),
    supabase.rpc("space_items", { p_space_id: spaceId }),
    supabase
      .from("item_last_price")
      .select("item_id, unit, unit_price_paise")
      .eq("space_id", spaceId),
  ]);
  if (cats.error) throw cats.error;
  if (items.error) throw items.error;
  if (prices.error) throw prices.error;

  const lastUnitPrices: Record<string, number> = {};
  for (const p of prices.data ?? []) {
    if (p.item_id && p.unit && p.unit_price_paise !== null) {
      lastUnitPrices[lastPriceKey(p.item_id, p.unit)] = toPaise(p.unit_price_paise);
    }
  }

  return {
    categories: (cats.data ?? []).map((c) => ({
      id: c.id,
      name: displayName(t, c.name),
      emoji: c.emoji,
      isFixed: c.is_fixed,
    })),
    items: (items.data ?? []).map((i) => ({
      id: i.id,
      name: displayName(t, i.name),
      aliases: allNames(i.name),
      emoji: i.emoji,
      imageUrl: i.image_url,
      unit: isUnit(i.default_unit) ? i.default_unit : "pcs",
      categoryId: i.category_id,
    })),
    lastUnitPrices,
  };
}

/** Today's (IST) spending in this space, for the "Aaj ka total" line after a save. RLS-scoped. */
export async function getTodayTotalPaise(spaceId: string): Promise<number> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("bills")
    .select("total_paise")
    .eq("space_id", spaceId)
    .eq("spent_on", todayIST())
    .is("deleted_at", null);
  if (error || !data) return 0;
  return data.reduce((sum, b) => sum + (b.total_paise ?? 0), 0);
}

/** Has anyone logged a bill in this space yet? (Drives the first-run hint.) */
export async function hasAnyBill(spaceId: string): Promise<boolean> {
  const supabase = await createClient();
  const { data } = await supabase.from("bills").select("id").eq("space_id", spaceId).limit(1);
  return Boolean(data?.length);
}
