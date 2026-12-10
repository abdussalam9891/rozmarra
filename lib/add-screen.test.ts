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

it("marks the built-in Other item in every language, and nothing else", () => {
  for (const lang of LANGS) {
    const { items } = toAddScreenData(getDict(lang), {
      categories: [],
      items: [item("Milk"), item("Other item")],
      prices: [],
    });
    expect(items.map((i) => i.isOther), lang).toEqual([false, true]);
  }
});
