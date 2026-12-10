import { beforeEach, describe, expect, it, vi } from "vitest";
import { lastPriceKey } from "@/lib/bill-draft";
import { toAddScreenData } from "@/lib/add-screen";
import { currentMonthIST, todayIST } from "@/lib/dates";
import { getDict } from "@/lib/i18n";
import type { SaveBillInput } from "@/lib/validation/bills";
import { categoryId, itemByName } from "./catalog";
import { generateDemoDb } from "./generate";
import { dayTotal, findBill, itemLastPrices, monthInsights, spaceCategories, spaceItems } from "./queries";
import { createDemoStore, type DemoStore } from "./store";

const ID = "b0b0b0b0-0000-4000-8000-000000000001";
const milk = itemByName("Milk packet");
const today = todayIST();
const month = currentMonthIST();

const bill = (patch: Partial<SaveBillInput> = {}): SaveBillInput => ({
  id: ID,
  spentOn: today,
  totalPaise: 9000,
  categoryId: categoryId("Doodh & Dairy"),
  paymentMode: "upi",
  note: null,
  items: [{ itemId: milk.id, qty: 2, unit: "packet", pricePaise: 9000 }],
  ...patch,
});

let store: DemoStore;
beforeEach(() => {
  store = createDemoStore(generateDemoDb(new Date()));
});

describe("demo store", () => {
  it("save, undo and restore move every screen's numbers", () => {
    const before = store.getSnapshot();
    const total = () => monthInsights(store.getSnapshot(), month).total_paise;
    const start = total();

    expect(store.saveBill(bill())).toEqual({ ok: true, data: { id: ID } });
    expect(total()).toBe(start + 9000);
    expect(dayTotal(store.getSnapshot(), today)).toBe(dayTotal(before, today) + 9000);

    expect(store.deleteBill(ID).ok).toBe(true);
    expect(total()).toBe(start);
    expect(findBill(store.getSnapshot(), ID)).toBeNull();
    expect(store.deleteBill(ID)).toEqual({ ok: false, code: "deleteNotAllowed" });

    expect(store.restoreBill(ID).ok).toBe(true);
    expect(total()).toBe(start + 9000);
    expect(store.restoreBill(ID)).toEqual({ ok: false, code: "restoreFailed" });
  });

  it("splits fixed and variable", () => {
    const split = () => {
      const { fixed_paise, variable_paise } = monthInsights(store.getSnapshot(), month);
      return [fixed_paise, variable_paise];
    };
    const [fixed, variable] = split();
    store.saveBill(bill({ categoryId: categoryId("Rent / EMI"), items: [] }));
    expect(split()).toEqual([fixed + 9000, variable]);
  });

  it("editing overwrites the same bill and keeps who added it and when", () => {
    const old = store.getSnapshot().bills[0];
    const count = store.getSnapshot().bills.length;
    store.saveBill(bill({ id: old.id, note: "  changed  " }));
    expect(store.getSnapshot().bills).toHaveLength(count);
    expect(findBill(store.getSnapshot(), old.id)).toMatchObject({
      total_paise: 9000,
      note: "changed",
      added_by: old.added_by,
      created_at: old.created_at,
    });
  });

  it("a new price becomes the next prefill", () => {
    const prefill = () => {
      const db = store.getSnapshot();
      return toAddScreenData(getDict("hinglish"), {
        categories: spaceCategories(db, today),
        items: spaceItems(db),
        prices: itemLastPrices(db),
      }).lastUnitPrices[lastPriceKey(milk.id, "packet")];
    };
    expect(prefill()).toBe(3500);
    store.saveBill(bill());
    expect(prefill()).toBe(4500);
    store.deleteBill(ID);
    expect(prefill()).toBe(3500);
  });

  it("refuses what the real app refuses", () => {
    expect(store.saveBill(bill({ totalPaise: null, items: [] }))).toEqual({ ok: false, code: "amountRequired" });
    expect(store.saveBill(bill({ categoryId: ID }))).toEqual({ ok: false, code: "cannotSave" });
    expect(store.createItem({ name: "  ", categoryId: null })).toEqual({ ok: false, code: "itemNameRequired" });
  });

  it("adds a custom item once", () => {
    const first = store.createItem({ name: "Kurkure", categoryId: null });
    expect(first).toMatchObject({ ok: true, data: { name: "Kurkure", unit: "pcs" } });
    expect(store.createItem({ name: "KURKURE", categoryId: null })).toEqual(first);
  });

  it("tells the screens about a change, and a new store starts over", () => {
    const listener = vi.fn();
    const unsubscribe = store.subscribe(listener);
    store.saveBill(bill());
    unsubscribe();
    store.deleteBill(ID);
    expect(listener).toHaveBeenCalledTimes(1);
    expect(findBill(createDemoStore(generateDemoDb(new Date())).getSnapshot(), ID)).toBeNull();
  });
});
