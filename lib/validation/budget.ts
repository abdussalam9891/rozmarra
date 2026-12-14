import { z } from "zod";
import { errCode } from "@/lib/i18n";
import { parseRupeesToPaise } from "@/lib/money";

/**
 * A budget from Settings. `amount` is what was typed in rupees ("20000",
 * "20,000"); null switches the budget off from this month. The space is never
 * part of the input: the server uses the current one, and RLS checks ownership.
 * Messages are error codes (t.err).
 */
export const setBudgetSchema = z.object({
  amount: z
    .string()
    .max(20, errCode("amountFormat"))
    .nullable()
    .transform((text, ctx) => {
      if (text === null) return null;
      if (text.trim() === "") {
        ctx.addIssue({ code: "custom", message: errCode("amountRequired") });
        return z.NEVER;
      }
      const paise = parseRupeesToPaise(text);
      if (paise === null) {
        ctx.addIssue({ code: "custom", message: errCode("amountFormat") });
        return z.NEVER;
      }
      if (paise <= 0) {
        ctx.addIssue({ code: "custom", message: errCode("amountZero") });
        return z.NEVER;
      }
      return paise;
    }),
  includeFixed: z.boolean(),
});

export type SetBudgetInput = z.input<typeof setBudgetSchema>;
