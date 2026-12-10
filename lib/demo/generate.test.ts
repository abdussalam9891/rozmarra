import { describe, expect, it } from "vitest";
import { addDays } from "@/lib/dates";
import { isValidPaise } from "@/lib/money";
import { saveBillSchema } from "@/lib/validation/bills";
import { categoryId, itemByName } from "./catalog";
import { generateDemoDb } from "./generate";

const NIGHT = new Date("2026-12-11T23:30:00+05:30");
const db = generateDemoDb(NIGHT);
const of = (category: string) => db.bills.filter((b) => b.category_id === categoryId(category));

describe("generateDemoDb", () => {
  it("gives the same output every time", () => {
    expect(generateDemoDb(NIGHT)).toEqual(db);
  });

  it("keeps each day's bills the same on later days", () => {
    const nextWeek = generateDemoDb(new Date("2026-12-18T23:30:00+05:30"));
    const shared = (bills: typeof db.bills) =>
      bills.filter((b) => b.spent_on >= "2026-10-18" && b.spent_on <= "2026-12-11");
    expect(shared(nextWeek.bills)).toEqual(shared(db.bills));
  });

  it("covers about two months ending today in IST, including all of last month", () => {
    const days = db.bills.map((b) => b.spent_on).sort();
    expect(days[0]).toBe("2026-10-11");
    expect(days.at(-1)).toBe("2026-12-11");
    // 00:30 IST on the 1st is still the previous day in UTC. 31-day months are the longest reach.
    const newMonth = generateDemoDb(new Date("2026-08-31T00:30:00+05:30"));
    expect(newMonth.bills.some((b) => b.spent_on === "2026-07-01")).toBe(true);
  });

  it("never shows a bill from later today", () => {
    const morning = new Date("2026-12-11T08:00:00+05:30");
    const bills = generateDemoDb(morning).bills;
    expect(bills.every((b) => Date.parse(b.created_at) <= morning.getTime())).toBe(true);
    expect(generateDemoDb(new Date("2026-12-11T00:30:00+05:30")).bills.at(-1)?.spent_on).toBe("2026-12-10");
  });

  it("uses whole, valid paise and bills the real form would accept", () => {
    const schema = saveBillSchema(NIGHT);
    for (const b of db.bills) {
      if (b.total_paise !== null) expect(isValidPaise(b.total_paise)).toBe(true);
      const parsed = schema.safeParse({
        id: b.id,
        spentOn: b.spent_on,
        totalPaise: b.total_paise,
        categoryId: b.category_id,
        paymentMode: b.payment_mode,
        note: b.note,
        items: b.items.map((i) => ({ itemId: i.item_id, qty: i.qty, unit: i.unit, pricePaise: i.price_paise })),
      });
      expect(parsed.success, b.id).toBe(true);
    }
    expect(new Set(db.bills.map((b) => b.id)).size).toBe(db.bills.length);
  });

  it("looks like a household, all year round", () => {
    for (let d = "2026-01-05"; d < "2027-01-05"; d = addDays(d, 13)) {
      const { bills } = generateDemoDb(new Date(`${d}T23:30:00+05:30`));
      const count = (category: string) => bills.filter((b) => b.category_id === categoryId(category)).length;
      expect(count("Doodh & Dairy"), `milk ${d}`).toBeGreaterThanOrEqual(50);
      expect(count("Sabzi & Fruits"), `sabzi ${d}`).toBeGreaterThanOrEqual(26);
      expect(count("Sabzi & Fruits"), `sabzi ${d}`).toBeLessThanOrEqual(39);
      expect(count("Bahar Khana / Delivery"), `eating out ${d}`).toBeGreaterThanOrEqual(5);
      expect(count("Bahar Khana / Delivery"), `eating out ${d}`).toBeLessThanOrEqual(10);
      expect([2, 3]).toContain(count("Rent / EMI"));
      expect([2, 3]).toContain(bills.filter((b) => b.total_paise === null).length);
      expect(bills.filter((b) => b.items.length >= 7).length, `ration ${d}`).toBeGreaterThanOrEqual(4);
    }
  });

  it("has the bills the demo promises", () => {
    expect(of("Rent / EMI").every((b) => b.total_paise === 1_500_000 && b.spent_on.endsWith("-01"))).toBe(true);
    const milk = itemByName("Milk packet").id;
    const milkLine = of("Doodh & Dairy").flatMap((b) => b.items).find((i) => i.item_id === milk);
    expect(milkLine).toMatchObject({ qty: 2, unit: "packet", price_paise: 7000 });
    expect(new Set(db.bills.map((b) => b.added_by)).size).toBe(3);
  });
});
