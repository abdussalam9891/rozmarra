import { expect, it } from "vitest";
import { toAddScreenData, type ItemRow } from "./add-screen";
import { getDict } from "./i18n";
import { LANGS } from "./prefs";

const item = (name: string): ItemRow => ({
  id: name,
  name,
  emoji: "➕",
  image_url: null,
  default_unit: "pcs",
  category_id: null,
});

it("marks the built-in Other item and category in every language, and nothing else", () => {
  for (const lang of LANGS) {
    const { items, categories } = toAddScreenData(getDict(lang), {
      categories: ["Rent", "Other"].map((name) => ({ id: name, name, emoji: "➕", is_fixed: false })),
      items: [item("Milk"), item("Other item")],
      prices: [],
    });
    expect(items.map((i) => i.isOther), lang).toEqual([false, true]);
    expect(categories.map((c) => c.isOther), lang).toEqual([false, true]);
  }
});
