import { z } from "zod";
import { MAX_QTY, PAYMENT_MODES, UNITS } from "@/lib/bill-draft";
import { addDays, isISODate, todayIST } from "@/lib/dates";
import { MAX_PAISE } from "@/lib/money";

const paise = z.number().int().min(0).max(MAX_PAISE);

export const billItemInputSchema = z.object({
  itemId: z.uuid(),
  qty: z
    .number()
    .positive()
    .max(MAX_QTY)
    // numeric(10,2) in the DB
    .refine((q) => Math.abs(q * 100 - Math.round(q * 100)) < 1e-6, "At most 2 decimals"),
  unit: z.enum(UNITS),
  pricePaise: paise.nullable(),
});

/**
 * Server-side check of a bill from the Add screen. space_id is NOT part of
 * the input: the server decides it from the user's membership.
 */
export function saveBillSchema(now: Date = new Date()) {
  // One day of slack for phones whose clock runs ahead.
  const latest = addDays(todayIST(now), 1);

  return z
    .object({
      id: z.uuid(),
      spentOn: z
        .string()
        .refine(isISODate, "Invalid date")
        .refine((d) => d >= "2000-01-01" && d <= latest, "Date future mein nahi ho sakti"),
      totalPaise: paise.min(1).nullable(),
      categoryId: z.uuid(),
      paymentMode: z.enum(PAYMENT_MODES),
      note: z
        .string()
        .trim()
        .max(200, "Note 200 letters se chhota rakho")
        .transform((s) => s || null)
        .nullable(),
      items: z.array(billItemInputSchema).max(100, "Ek bill mein 100 se zyada items nahi"),
    })
    .superRefine((bill, ctx) => {
      if (bill.totalPaise !== null) return;
      // The bill total is the truth: it may be empty only for "price missing" bills,
      // i.e. items were logged but nobody remembers any price.
      if (bill.items.length === 0) {
        ctx.addIssue({ code: "custom", path: ["totalPaise"], message: "Amount daalo" });
      } else if (bill.items.some((i) => i.pricePaise !== null)) {
        ctx.addIssue({
          code: "custom",
          path: ["totalPaise"],
          message: "Bill total daalo, ya items ka total use karo",
        });
      }
    });
}

export type SaveBillInput = z.input<ReturnType<typeof saveBillSchema>>;

export const itemNameSchema = z
  .string()
  .transform((s) => s.replace(/\s+/g, " ").trim())
  .pipe(z.string().min(1, "Item ka naam likho").max(60, "Naam 60 letters se chhota rakho"));

export const createItemSchema = z.object({
  name: itemNameSchema,
  categoryId: z.uuid().nullable(),
});
