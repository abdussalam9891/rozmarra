/**
 * Date helpers. Hard rule: every "which day does this belong to" question is
 * answered in Asia/Kolkata (IST, UTC+5:30, no DST). An entry at 00:30 IST
 * belongs to that IST day even though it is still "yesterday" in UTC.
 *
 * Calendar dates are passed around as ISO strings "YYYY-MM-DD" (`ISODate`),
 * matching Postgres `date`. Month keys are "YYYY-MM".
 */

export const IST_TIME_ZONE = "Asia/Kolkata";

/** "YYYY-MM-DD" */
export type ISODate = string;
/** "YYYY-MM" */
export type MonthKey = string;

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MONTH_KEY_RE = /^(\d{4})-(\d{2})$/;

const istPartsFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: IST_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** The IST calendar date of an instant. */
export function toISTDate(instant: Date | string | number): ISODate {
  const d = instant instanceof Date ? instant : new Date(instant);
  if (Number.isNaN(d.getTime())) throw new Error(`Invalid instant: ${String(instant)}`);
  const parts = istPartsFormatter.formatToParts(d);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

/**
 * THE helper for "today". Use this everywhere — never `new Date().toISOString().slice(0, 10)`,
 * which gives the UTC date and is wrong between 00:00 and 05:30 IST.
 */
export function todayIST(now: Date = new Date()): ISODate {
  return toISTDate(now);
}

export function isISODate(value: string): value is ISODate {
  const m = ISO_DATE_RE.exec(value);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const dt = new Date(Date.UTC(y, mo - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d;
}

/** Parse an ISODate to a UTC-midnight Date (for pure calendar arithmetic). */
function parseISODate(date: ISODate): Date {
  if (!isISODate(date)) throw new Error(`Invalid ISO date: ${date}`);
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function formatUTCDate(d: Date): ISODate {
  return d.toISOString().slice(0, 10); // safe: d is UTC midnight of a calendar date
}

/** Calendar arithmetic on an ISODate (timezone-free). */
export function addDays(date: ISODate, days: number): ISODate {
  const d = parseISODate(date);
  d.setUTCDate(d.getUTCDate() + days);
  return formatUTCDate(d);
}

export function yesterdayIST(now: Date = new Date()): ISODate {
  return addDays(todayIST(now), -1);
}

// Fixed names instead of Intl: ICU output (commas, abbreviations) varies across
// browsers/Android versions, and these labels must be identical everywhere.
/** Weekday (Sunday first) and month names in one language: `t.dates`. */
export type DateNames = {
  weekdays: readonly string[];
  monthsShort: readonly string[];
  monthsLong: readonly string[];
};

const ENGLISH_NAMES: DateNames = {
  weekdays: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
  monthsShort: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
  monthsLong: [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
  ],
};

/**
 * Day label: "Aaj", "Kal", "Sat, 5 Dec", or "Fri, 5 Dec 2025" for other years.
 * `words` gives "today"/"yesterday" in the user's language (default Hinglish).
 */
export function dayLabel(
  date: ISODate,
  today: ISODate = todayIST(),
  words: { today: string; yesterday: string } = { today: "Aaj", yesterday: "Kal" },
  names: DateNames = ENGLISH_NAMES,
): string {
  if (date === today) return words.today;
  if (date === addDays(today, -1)) return words.yesterday;
  const d = parseISODate(date);
  const label = `${names.weekdays[d.getUTCDay()]}, ${d.getUTCDate()} ${names.monthsShort[d.getUTCMonth()]}`;
  return date.slice(0, 4) === today.slice(0, 4) ? label : `${label} ${d.getUTCFullYear()}`;
}

const timeFormatter = new Intl.DateTimeFormat("en-IN", {
  timeZone: IST_TIME_ZONE,
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});

/** Time of an instant in IST, e.g. "4:05 pm". */
export function formatTimeIST(instant: Date | string | number): string {
  const d = instant instanceof Date ? instant : new Date(instant);
  return timeFormatter.format(d);
}

// ---------- Months ----------

export function monthKeyOf(date: ISODate): MonthKey {
  if (!isISODate(date)) throw new Error(`Invalid ISO date: ${date}`);
  return date.slice(0, 7);
}

export function currentMonthIST(now: Date = new Date()): MonthKey {
  return monthKeyOf(todayIST(now));
}

/** The 1st of the month `date` is in. */
export function monthStartOf(date: ISODate): ISODate {
  return `${monthKeyOf(date)}-01`;
}

/**
 * A monthly rule for `dayOfMonth`, made on `today`: has this month's day already
 * gone by? (Today itself hasn't: that bill is posted right away.)
 */
export function dayPassedThisMonth(dayOfMonth: number, today: ISODate): boolean {
  return dayOfMonth < Number(today.slice(8, 10));
}

export function isMonthKey(value: string): value is MonthKey {
  const m = MONTH_KEY_RE.exec(value);
  return Boolean(m) && Number(m![2]) >= 1 && Number(m![2]) <= 12;
}

/** The month asked for in a URL; missing, bad or future months fall back to the current one. */
export function monthFromQuery(value: string | null, currentMonth: MonthKey): MonthKey {
  return value && isMonthKey(value) && value <= currentMonth ? value : currentMonth;
}

/** Move a month key by n months: shiftMonth("2026-01", -1) → "2025-12". */
export function shiftMonth(month: MonthKey, n: number): MonthKey {
  if (!isMonthKey(month)) throw new Error(`Invalid month key: ${month}`);
  const [y, m] = month.split("-").map(Number);
  const idx = y * 12 + (m - 1) + n;
  const ny = Math.floor(idx / 12);
  const nm = (idx % 12) + 1;
  return `${String(ny).padStart(4, "0")}-${String(nm).padStart(2, "0")}`;
}

/**
 * Date range of a month for SQL: `spent_on >= start AND spent_on < endExclusive`.
 * Also returns the inclusive last day for display.
 */
export function monthRange(month: MonthKey): {
  start: ISODate;
  endExclusive: ISODate;
  lastDay: ISODate;
} {
  const start = `${month}-01`;
  const endExclusive = `${shiftMonth(month, 1)}-01`;
  return { start, endExclusive, lastDay: addDays(endExclusive, -1) };
}

/**
 * The part of last month that `month` is compared with, like for like. For the
 * current month: last month's days 1 to today's day of month (Dec 13 → Nov 1–13).
 * When last month is that short or shorter (Mar 30 → all of Feb), and for any
 * past month: all of it, and `days` is null. SQL: get_month_insights() does the same.
 */
export function compareWindow(
  month: MonthKey,
  today: ISODate,
): { start: ISODate; endExclusive: ISODate; days: number | null } {
  const prev = monthRange(shiftMonth(month, -1));
  const day = Number(today.slice(8, 10));
  const prevLength = Number(prev.lastDay.slice(8, 10));
  if (monthKeyOf(today) !== month || day >= prevLength) {
    return { start: prev.start, endExclusive: prev.endExclusive, days: null };
  }
  return { start: prev.start, endExclusive: addDays(prev.start, day), days: day };
}

/** "December 2026" */
export function monthLabel(month: MonthKey, names: DateNames = ENGLISH_NAMES): string {
  if (!isMonthKey(month)) throw new Error(`Invalid month key: ${month}`);
  const [y, m] = month.split("-").map(Number);
  return `${names.monthsLong[m - 1]} ${y}`;
}

/** "Dec 2026" (month switcher pill). */
export function monthLabelShort(month: MonthKey, names: DateNames = ENGLISH_NAMES): string {
  if (!isMonthKey(month)) throw new Error(`Invalid month key: ${month}`);
  const [y, m] = month.split("-").map(Number);
  return `${names.monthsShort[m - 1]} ${y}`;
}

/** "December" in the current year, "December 2025" otherwise (screen titles). */
export function monthTitle(
  month: MonthKey,
  currentMonth: MonthKey,
  names: DateNames = ENGLISH_NAMES,
): string {
  if (!isMonthKey(month)) throw new Error(`Invalid month key: ${month}`);
  const [y, m] = month.split("-").map(Number);
  return month.slice(0, 4) === currentMonth.slice(0, 4) ? names.monthsLong[m - 1] : `${names.monthsLong[m - 1]} ${y}`;
}
