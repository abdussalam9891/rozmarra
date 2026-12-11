import { todayIST } from "@/lib/dates";
import { toAddScreenData } from "@/lib/add-screen";
import type { Unit } from "@/lib/bill-draft";
import { billTitle, TODAY_ENTRIES } from "@/lib/history";
import { displayName } from "@/lib/i18n";
import { getT } from "@/lib/i18n/server";
import type { CategoryKey } from "@/lib/parse/categories";
import { OTHER_CATEGORY } from "@/lib/other";
import { createClient } from "@/lib/supabase/server";

export type AddCategory = {
  id: string;
  name: string;
  emoji: string;
  isFixed: boolean;
  /** The built-in "Other": picking it asks what the thing was. */
  isOther: boolean;
  /** Built-in categories: the key the "Likh ke daalo" parser uses. */
  key: CategoryKey | null;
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
  /** The built-in "Other item" tile: tapping it asks what the thing was. */
  isOther?: boolean;
};

export type AddScreenData = {
  /** Most-used first for this space (last 90 days), then default order. */
  categories: AddCategory[];
  /** Most-bought first for this space, then starter order. */
  items: AddItem[];
  /** "itemId:unit" → last known price for ONE unit, in paise. */
  lastUnitPrices: Record<string, number>;
};

/** One of today's bills, as a small row under the composer. */
export type TodayEntry = { id: string; title: string; emoji: string; totalPaise: number | null };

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

  return toAddScreenData(t, {
    categories: cats.data ?? [],
    items: items.data ?? [],
    prices: prices.data ?? [],
  });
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

/** The last few bills written for today (IST), newest first. RLS-scoped. */
export async function getTodayEntries(spaceId: string): Promise<TodayEntry[]> {
  const [supabase, t] = await Promise.all([createClient(), getT()]);
  const { data, error } = await supabase
    .from("bills")
    .select("id, note, total_paise, categories(name, emoji), bill_items(items(name))")
    .eq("space_id", spaceId)
    .eq("spent_on", todayIST())
    .is("deleted_at", null)
    .order("created_at", { ascending: false })
    .limit(TODAY_ENTRIES);
  // Only a reminder of what's in: without it the screen still works.
  if (error || !data) return [];
  return data.map((b) => ({
    id: b.id,
    title: billTitle({
      note: b.note,
      is_other: b.categories.name === OTHER_CATEGORY,
      category_name: displayName(t, b.categories.name),
      items: b.bill_items.map((i) => ({ name: displayName(t, i.items.name) })),
    }),
    emoji: b.categories.emoji,
    totalPaise: b.total_paise,
  }));
}

/** Has anyone logged a bill in this space yet? (Drives the first-run hint.) */
export async function hasAnyBill(spaceId: string): Promise<boolean> {
  const supabase = await createClient();
  const { data } = await supabase.from("bills").select("id").eq("space_id", spaceId).limit(1);
  return Boolean(data?.length);
}
