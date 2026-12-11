import { describe, expect, it } from "vitest";
import { toAddScreenData } from "@/lib/add-screen";
import { todayIST } from "@/lib/dates";
import { DEMO_CATEGORIES } from "@/lib/demo/catalog";
import { getDict } from "@/lib/i18n";
import { saveBillSchema } from "@/lib/validation/bills";
import { cardsToBills, toCards } from "./cards";
import { CATEGORY_KEYS } from "./categories";
import { parsePipeline, rulesOnly } from "./pipeline";
import { parseWithRules } from "./rules";

const today = todayIST();
// In Hindi: the keys must not depend on the language on screen.
const { categories } = toAddScreenData(getDict("hindi"), { categories: DEMO_CATEGORIES, items: [], prices: [] });
let n = 0;
const newId = () => `b0b0b0b0-0000-4000-8000-${String(++n).padStart(12, "0")}`;
const cardsFor = (text: string) => toCards(parseWithRules(text, today).items, categories, newId);

describe("cards", () => {
  it("every built-in category has a key", () => {
    expect(categories.map((c) => c.key).sort()).toEqual([...CATEGORY_KEYS].sort());
  });

  it("become ordinary bills that pass the save path's own check", () => {
    const bills = cardsToBills(cardsFor("2 kilo aloo 60 cash, doodh 70, gift 300"))!;
    expect(bills.map((b) => [b.note, b.totalPaise, b.paymentMode])).toEqual([
      ["aloo (2 kilo)", 6000, "cash"],
      ["doodh", 7000, "upi"],
      ["gift", 30000, "upi"],
    ]);
    expect(bills[2].categoryId).toBe(categories.find((c) => c.isOther)!.id);
    for (const b of bills) expect(saveBillSchema().safeParse(b).success).toBe(true);
    // Same cards, same ids: a retry can't duplicate anything.
    expect(new Set(bills.map((b) => b.id)).size).toBe(3);
  });

  it("can't be saved while an amount is empty or wrong", () => {
    const [card] = cardsFor("doodh 70");
    for (const amountText of ["", "0", "abc"]) expect(cardsToBills([{ ...card, amountText }])).toBeNull();
  });
});

describe("pipeline", () => {
  const ai = (...amounts: number[]) =>
    amounts.map((amount_paise) => ({ item: "x", amount_paise, category: "other" as const, date: today, source: "ai" as const }));

  it("doesn't ask the AI when the rules read everything, or for empty text", async () => {
    const never = () => Promise.reject(new Error("asked"));
    expect((await parsePipeline("doodh 70", today, never)).items).toHaveLength(1);
    expect(await parsePipeline("  ", today, never)).toEqual({ items: [], failed: true });
  });

  it("uses the AI for leftovers, and the rules' part when the AI finds nothing", async () => {
    expect(await parsePipeline("chacha ko 500", today, async () => ai(50000))).toEqual({ items: ai(50000), failed: false });
    const back = await parsePipeline("doodh 70, asdf", today, async () => []);
    expect(back).toMatchObject({ failed: true, items: [{ item: "doodh", source: "rules" }] });
  });

  it("offline: what the rules got, and a lone amount to prefill", () => {
    expect(rulesOnly(parseWithRules("chacha 500", today), today)).toMatchObject({ failed: false, items: [{ item: "chacha" }] });
    expect(rulesOnly(parseWithRules("500", today), today)).toMatchObject({ failed: true, items: [{ item: "", amount_paise: 50000 }] });
  });
});
