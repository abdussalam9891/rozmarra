/**
 * Month export as CSV (Settings → Export CSV). One row per bill, oldest first,
 * built from the same space_history() feed the History screen uses.
 *
 * Made to open cleanly in Excel and Google Sheets on a phone or laptop:
 * UTF-8 with a BOM (so ₹ and emoji survive Excel), CRLF line endings,
 * RFC 4180 quoting, and amounts as plain decimals ("70.00") so they sum.
 */
import { PAYMENT_LABELS, type PaymentMode } from "@/lib/bill-draft";
import type { HistoryBill, HistoryFeed } from "@/lib/history";
import { formatINR, paiseToDecimal } from "@/lib/money";

const HEADER = [
  "Date",
  "Category",
  "Amount (INR)",
  "Price missing",
  "Payment",
  "Items",
  "Note",
  "Added by",
] as const;

/**
 * Quote one cell. Text a person typed (notes, item and member names) that starts
 * with = + - @ is prefixed with ' so a spreadsheet shows it instead of running
 * it as a formula.
 */
export function csvCell(value: string, { userText = false } = {}): string {
  let v = value;
  if (userText && /^[=+\-@\t\r]/.test(v)) v = `'${v}`;
  return /[",\r\n]/.test(v) || v !== v.trim() ? `"${v.replace(/"/g, '""')}"` : v;
}

/** "Milk packet 2 packet ₹60; Bread 1 pcs" */
export function itemsSummary(items: HistoryBill["items"]): string {
  return items
    .map((i) => {
      const price = i.price_paise === null ? "" : ` ${formatINR(i.price_paise)}`;
      return `${i.name} ${i.qty} ${i.unit}${price}`;
    })
    .join("; ");
}

export function billsToCsv(feed: HistoryFeed): string {
  const bills = feed.days
    .flatMap((d) => d.bills)
    .sort((a, b) =>
      a.spent_on === b.spent_on
        ? a.created_at.localeCompare(b.created_at)
        : a.spent_on.localeCompare(b.spent_on),
    );

  const rows = bills.map((b) =>
    [
      csvCell(b.spent_on),
      csvCell(b.category_name, { userText: true }),
      csvCell(b.total_paise === null ? "" : paiseToDecimal(b.total_paise)),
      csvCell(b.total_paise === null ? "Yes" : ""),
      csvCell(PAYMENT_LABELS[b.payment_mode as PaymentMode] ?? b.payment_mode),
      csvCell(itemsSummary(b.items), { userText: true }),
      csvCell(b.note ?? "", { userText: true }),
      csvCell(b.added_by_name ?? "", { userText: true }),
    ].join(","),
  );

  return "﻿" + [HEADER.join(","), ...rows].join("\r\n") + "\r\n";
}
