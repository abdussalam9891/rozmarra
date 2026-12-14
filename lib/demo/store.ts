/**
 * The demo's "backend": the data and every write, in memory only. Nothing here
 * touches the network or the phone's storage, so a page refresh starts over.
 */
import type { AddItem } from "@/lib/add-data";
import { errCode, type ErrorCode } from "@/lib/i18n";
import { currentMonthIST } from "@/lib/dates";
import { createItemSchema, saveBillSchema, type SaveBillInput } from "@/lib/validation/bills";
import { setBudgetSchema, type SetBudgetInput } from "@/lib/validation/budget";
import type { DemoItem } from "./catalog";
import type { DemoBill, DemoDb } from "./types";

type Result<T = undefined> = { ok: true; data: T } | { ok: false; code: ErrorCode };

export type DemoStore = ReturnType<typeof createDemoStore>;

const toAddItem = (i: DemoItem): AddItem => ({
  id: i.id,
  name: i.name,
  emoji: i.emoji,
  imageUrl: i.image_url,
  unit: i.default_unit,
  categoryId: i.category_id,
});

export function createDemoStore(initial: DemoDb) {
  let db = initial;
  const listeners = new Set<() => void>();

  function update(patch: Partial<DemoDb>) {
    db = { ...db, ...patch };
    listeners.forEach((l) => l());
  }

  function setDeleted(id: string, deleted: boolean): boolean {
    if (!db.bills.some((b) => b.id === id && b.deleted !== deleted)) return false;
    update({ bills: db.bills.map((b) => (b.id === id ? { ...b, deleted } : b)) });
    return true;
  }

  return {
    getSnapshot: (): DemoDb => db,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },

    /** Like save_bill(): creates the bill, or overwrites the one with this id. */
    saveBill(input: SaveBillInput): Result<{ id: string }> {
      const parsed = saveBillSchema().safeParse(input);
      // The schema's messages are error codes; anything else is bad data the form can't make.
      if (!parsed.success) return { ok: false, code: parsed.error.issues[0].message as ErrorCode };
      const bill = parsed.data;
      if (
        !db.categories.some((c) => c.id === bill.categoryId) ||
        bill.items.some((l) => !db.items.some((i) => i.id === l.itemId))
      ) {
        return { ok: false, code: errCode("cannotSave") };
      }

      const fields = {
        spent_on: bill.spentOn,
        total_paise: bill.totalPaise,
        category_id: bill.categoryId,
        payment_mode: bill.paymentMode,
        note: bill.note,
        items: bill.items.map((l) => ({
          item_id: l.itemId,
          qty: l.qty,
          unit: l.unit,
          price_paise: l.pricePaise,
        })),
      };
      const exists = db.bills.some((b) => b.id === bill.id);
      const created: DemoBill = {
        id: bill.id,
        added_by: db.myId,
        created_at: new Date().toISOString(),
        deleted: false,
        ...fields,
      };
      update({
        bills: exists
          ? db.bills.map((b) => (b.id === bill.id ? { ...b, ...fields } : b))
          : [...db.bills, created],
      });
      return { ok: true, data: { id: bill.id } };
    },

    deleteBill: (id: string): Result =>
      setDeleted(id, true)
        ? { ok: true, data: undefined }
        : { ok: false, code: errCode("deleteNotAllowed") },

    restoreBill: (id: string): Result =>
      setDeleted(id, false)
        ? { ok: true, data: undefined }
        : { ok: false, code: errCode("restoreFailed") },

    /** Like set_space_budget(): from this month on; a second change this month updates the same row. */
    setBudget(input: SetBudgetInput, now: Date = new Date()): Result {
      const parsed = setBudgetSchema.safeParse(input);
      if (!parsed.success) return { ok: false, code: parsed.error.issues[0].message as ErrorCode };
      const row = {
        effective_from: currentMonthIST(now),
        amount_paise: parsed.data.amount,
        include_fixed: parsed.data.includeFixed,
      };
      update({ budgets: [...db.budgets.filter((b) => b.effective_from !== row.effective_from), row] });
      return { ok: true, data: undefined };
    },

    /** A new item for this home. Same name as one already added here: returns that one. */
    createItem(input: { name: string; categoryId: string | null }): Result<AddItem> {
      const parsed = createItemSchema.safeParse(input);
      if (!parsed.success) return { ok: false, code: parsed.error.issues[0].message as ErrorCode };
      const { name, categoryId } = parsed.data;

      const same = db.items.find((i) => !i.is_global && i.name.toLowerCase() === name.toLowerCase());
      if (same) return { ok: true, data: toAddItem(same) };

      // Defaults of the items table.
      const item: DemoItem = {
        id: crypto.randomUUID(),
        is_global: false,
        name,
        emoji: "🏷️",
        image_url: null,
        default_unit: "pcs",
        category_id: categoryId,
        sort_order: 1000,
      };
      update({ items: [...db.items, item] });
      return { ok: true, data: toAddItem(item) };
    },
  };
}
