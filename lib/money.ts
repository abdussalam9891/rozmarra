/**
 * Money helpers. Hard rule: money is always an integer number of paise.
 * ₹70 → 7000. We never do float arithmetic on amounts.
 *
 * Postgres `bigint` comes back from supabase-js as a JS number (or a string
 * from some RPCs); amounts up to Number.MAX_SAFE_INTEGER paise (~₹90 lakh crore)
 * are exact, which is far beyond any household amount.
 */

/** Upper bound for a single entry: ₹10 crore. Catches fat-finger typos. */
export const MAX_PAISE = 10_000_000_000;

export type PaiseLike = number | bigint | string;

/** Normalise a DB/RPC value to an integer paise number. Throws if not an integer. */
export function toPaise(value: PaiseLike): number {
  const n =
    typeof value === "bigint"
      ? Number(value)
      : typeof value === "string"
        ? Number(value.trim())
        : value;
  if (!Number.isSafeInteger(n)) {
    throw new Error(`Invalid paise value: ${String(value)}`);
  }
  return n;
}

/** True for a non-negative integer paise amount within MAX_PAISE. */
export function isValidPaise(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isSafeInteger(value) &&
    value >= 0 &&
    value <= MAX_PAISE
  );
}

/**
 * Parse what a user typed ("70", "70.5", "₹1,200.75", " 99 ") into paise.
 * Pure string parsing — no floats. Returns null for empty/invalid input,
 * negatives, more than 2 decimal places, or amounts above MAX_PAISE.
 */
export function parseRupeesToPaise(input: string): number | null {
  const cleaned = input.replace(/[₹,\s]/g, "");
  const match = /^(\d*)(?:\.(\d{0,2}))?$/.exec(cleaned);
  if (!match) return null;
  const [, whole = "", frac = ""] = match;
  if (whole === "" && frac === "") return null;

  const rupees = whole === "" ? 0 : Number(whole);
  const paisePart = Number(frac.padEnd(2, "0"));
  const paise = rupees * 100 + paisePart;
  if (!Number.isSafeInteger(paise) || paise > MAX_PAISE) return null;
  return paise;
}

/**
 * Indian digit grouping for what is being typed, display only: "124500" →
 * "1,24,500", "1245.5" → "1,245.5", "1245." → "1,245.". Typed commas and
 * spaces are regrouped. Anything that isn't digits with an optional decimal
 * part is returned as typed, so a mistake stays visible.
 */
export function groupAmountInput(text: string): string {
  const cleaned = text.replace(/[,\s]/g, "");
  const match = /^(\d*)(\.\d*)?$/.exec(cleaned);
  if (!match) return text;
  const [, whole = "", rest = ""] = match;
  if (whole.length <= 3) return whole + rest;
  const last3 = whole.slice(-3);
  const head = whole.slice(0, -3).replace(/\B(?=(\d{2})+$)/g, ",");
  return `${head},${last3}${rest}`;
}

/** Split paise into rupee/paise strings without floats. */
function splitPaise(paise: number): { sign: string; rupees: string; frac: string } {
  const abs = Math.abs(paise);
  return {
    sign: paise < 0 ? "-" : "",
    rupees: String(Math.trunc(abs / 100)), // exact: integer division of a safe integer
    frac: String(abs % 100).padStart(2, "0"),
  };
}

/** Value for an <input> pre-fill: 7000 → "70", 7050 → "70.50". */
export function paiseToInputValue(value: PaiseLike): string {
  const { sign, rupees, frac } = splitPaise(toPaise(value));
  return frac === "00" ? `${sign}${rupees}` : `${sign}${rupees}.${frac}`;
}

/** Plain decimal for spreadsheets (no ₹, no commas): 7000 → "70.00", 7050 → "70.50". */
export function paiseToDecimal(value: PaiseLike): string {
  const { sign, rupees, frac } = splitPaise(toPaise(value));
  return `${sign}${rupees}.${frac}`;
}

const inrWhole = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

const inrWithPaise = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/**
 * Display an amount in Indian format: 7000 → "₹70", 7050 → "₹70.50",
 * 123456700 → "₹12,34,567". Paise are shown only when non-zero,
 * unless `alwaysShowPaise` is set.
 */
export function formatINR(
  value: PaiseLike,
  { alwaysShowPaise = false }: { alwaysShowPaise?: boolean } = {},
): string {
  const { sign, rupees, frac } = splitPaise(toPaise(value));
  // Intl accepts decimal strings, so the formatter never sees a float.
  const decimal = `${sign}${rupees}.${frac}` as `${number}`;
  return frac === "00" && !alwaysShowPaise
    ? inrWhole.format(decimal)
    : inrWithPaise.format(decimal);
}

/** Sum paise values exactly. */
export function sumPaise(values: Iterable<PaiseLike | null | undefined>): number {
  let total = 0;
  for (const v of values) {
    if (v === null || v === undefined) continue;
    total += toPaise(v);
  }
  if (!Number.isSafeInteger(total)) throw new Error("Paise sum overflow");
  return total;
}

/**
 * Whole-number % change from `previous` to `current` (e.g. 18 for ↑18%).
 * Returns null when there is no previous amount to compare against.
 */
export function percentChange(current: PaiseLike, previous: PaiseLike): number | null {
  const prev = toPaise(previous);
  if (prev === 0) return null;
  return Math.round(((toPaise(current) - prev) * 100) / prev);
}
