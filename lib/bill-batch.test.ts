import { beforeEach, describe, expect, it } from "vitest";
import { currentMonthIST, todayIST } from "@/lib/dates";
import { categoryId } from "@/lib/demo/catalog";
import { generateDemoDb } from "@/lib/demo/generate";
import { dayTotal, findBill, monthInsights } from "@/lib/demo/queries";
import { createDemoStore, type DemoStore } from "@/lib/demo/store";
import { memoryStore, syncQueue, toQueued } from "@/lib/offline/queue";
import type { SaveBillInput } from "@/lib/validation/bills";
import { removeBatch, saveBatch } from "./bill-batch";

const today = todayIST();
const id = (n: number) => `b0b0b0b0-0000-4000-8000-00000000000${n}`;
const bill = (n: number, category: string, totalPaise: number): SaveBillInput => ({
  id: id(n),
  spentOn: today,
  totalPaise,
  categoryId: categoryId(category),
  paymentMode: "cash",
  note: "Sunday bazaar",
  items: [],
});
/** ₹500 = 300 + 100 + 100 */
const split = [
  bill(1, "Ration / Groceries", 30000),
  bill(2, "Doodh & Dairy", 10000),
  bill(3, "Sabzi & Fruits", 10000),
];
const ids = split.map((b) => b.id);

let store: DemoStore;
const save = async (b: SaveBillInput) => {
  const res = store.saveBill(b);
  return res.ok ? { ok: true as const } : { ok: false as const, error: res.code };
};
const remove = async (billId: string) => {
  const res = store.deleteBill(billId);
  return res.ok ? { ok: true as const } : { ok: false as const, error: res.code };
};

beforeEach(() => {
  store = createDemoStore(generateDemoDb(new Date()));
});

describe("a split in the demo", () => {
  it("makes one bill per category, counts the total once, and Undo removes every bill", async () => {
    const db = () => store.getSnapshot();
    const month = () => monthInsights(db(), currentMonthIST()).total_paise;
    const [day0, month0, count0] = [dayTotal(db(), today), month(), db().bills.length];

    expect(await saveBatch(split, save)).toEqual({ status: "saved" });
    expect(db().bills).toHaveLength(count0 + 3);
    expect(dayTotal(db(), today)).toBe(day0 + 50000);
    expect(month()).toBe(month0 + 50000);
    for (const b of split) {
      expect(findBill(db(), b.id)).toMatchObject({
        total_paise: b.totalPaise,
        category_id: b.categoryId,
        spent_on: today,
        payment_mode: "cash",
        note: "Sunday bazaar",
      });
    }

    expect(await removeBatch(ids, remove)).toEqual({ removedIds: ids, failed: null });
    expect(ids.map((x) => findBill(db(), x))).toEqual([null, null, null]);
    expect(dayTotal(db(), today)).toBe(day0);
    expect(month()).toBe(month0);
  });

  it("saving again with the same ids makes no duplicates", async () => {
    await saveBatch(split, save);
    const count = store.getSnapshot().bills.length;
    await saveBatch(split, save);
    expect(store.getSnapshot().bills).toHaveLength(count);
  });
});

describe("a split that stops halfway", () => {
  it("says which bills were saved when the server refuses one", async () => {
    const bad = { ...split[1], categoryId: id(9) };
    expect(await saveBatch([split[0], bad, split[2]], save)).toEqual({
      status: "refused",
      error: "cannotSave",
      savedIds: [ids[0]],
    });
    expect(findBill(store.getSnapshot(), ids[2])).toBeNull();
  });

  it("no network: the rest can be queued, synced and then undone completely", async () => {
    const res = await saveBatch(split, async (b) => {
      if (b.id === ids[1]) throw new TypeError("Failed to fetch");
      return save(b);
    });
    expect(res).toMatchObject({ status: "failed", savedIds: [ids[0]], rest: [split[1], split[2]] });
    if (res.status !== "failed") return;

    const queue = memoryStore();
    await queue.putAll(toQueued(res.rest, "space-1", 1));
    const synced = await syncQueue(queue, async (b) => {
      const r = await save(b.input);
      return r.ok ? r : { ok: false, code: "invalid", error: r.error };
    });
    expect(synced.synced.map((b) => b.id)).toEqual([ids[1], ids[2]]);
    expect(queue.all()).toEqual([]);

    expect((await removeBatch(ids, remove)).removedIds).toEqual(ids);
  });
});

describe("removeBatch", () => {
  it("carries on after a failure and reports it", async () => {
    const flaky = (fail: () => { ok: false; error: string }) => async (x: string) =>
      x === ids[0] ? fail() : { ok: true as const };
    expect(await removeBatch(ids, flaky(() => ({ ok: false, error: "no" })))).toEqual({
      removedIds: [ids[1], ids[2]],
      failed: { error: "no" },
    });
    const offline = await removeBatch(ids, flaky(() => { throw new TypeError("Failed to fetch"); }));
    expect(offline).toEqual({ removedIds: [ids[1], ids[2]], failed: { error: null } });
  });
});
