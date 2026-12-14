/**
 * Sample data for the public demo: about two months of the Sharma family's
 * spending, ending today (IST). Seeded per day and per week, so the same day
 * always has the same bills, whenever the demo is opened.
 */
import type { PaymentMode } from "@/lib/bill-draft";
import { addDays, todayIST, type ISODate } from "@/lib/dates";
import type { SpaceMember } from "@/lib/spaces";
import { categoryId, DEMO_CATEGORIES, DEMO_ITEMS, itemByName } from "./catalog";
import type { DemoBill, DemoBillItem, DemoDb } from "./types";

export const DEMO_SPACE_ID = "5bace000-0000-4000-8000-000000000001";
export const DEMO_SPACE_NAME = "Sharma Family";

export const SUNITA = "0a000000-0000-4000-8000-000000000001";
export const RAJESH = "0a000000-0000-4000-8000-000000000002";
export const AARAV = "0a000000-0000-4000-8000-000000000003";

/** The visitor is Sunita, the owner, so every bill can be edited and deleted. */
export const DEMO_MEMBERS: SpaceMember[] = [
  { userId: SUNITA, displayName: "Sunita", role: "owner" },
  { userId: RAJESH, displayName: "Rajesh", role: "member" },
  { userId: AARAV, displayName: "Aarav", role: "member" },
];

/** Enough days back to always cover the whole of last month, so "vs last month" is fair. */
const DAYS_BACK = 61;

type Rng = {
  /** Whole number from lo to hi, in multiples of step. */
  int(lo: number, hi: number, step?: number): number;
  chance(p: number): boolean;
  pick<T>(list: readonly T[]): T;
  /** n different entries, in random order. */
  sample<T>(list: readonly T[], n: number): T[];
};

/** FNV-1a hash of the seed text, then mulberry32. */
function rng(seed: string): Rng {
  let h = 0x811c9dc5;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 0x01000193);
  const next = () => {
    h = (h + 0x6d2b79f5) | 0;
    let x = Math.imul(h ^ (h >>> 15), 1 | h);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
  const int = (lo: number, hi: number, step = 1) =>
    lo + Math.floor(next() * (Math.floor((hi - lo) / step) + 1)) * step;
  return {
    int,
    chance: (p) => next() < p,
    pick: (list) => list[int(0, list.length - 1)],
    sample: (list, n) => {
      const rest = [...list];
      return Array.from({ length: Math.min(n, rest.length) }, () => rest.splice(int(0, rest.length - 1), 1)[0]);
    },
  };
}

/** Rupees → paise. Whole rupees only, so always an exact integer. */
const rs = (rupees: number) => rupees * 100;

/** 0 = Monday … 6 = Sunday. (1 Jan 2024 was a Monday.) */
function weekday(date: ISODate): number {
  const days = Math.round((Date.parse(date) - Date.parse("2024-01-01")) / 86_400_000);
  return ((days % 7) + 7) % 7;
}

const SABZI_DAYS = [
  [0, 2, 5],
  [1, 3, 6],
  [0, 2, 4, 6],
  [1, 3, 5, 6],
] as const;

// item, quantity, lowest and highest price for that quantity (₹)
const SABZI: [string, number, number, number][] = [
  ["Onion", 1, 30, 45],
  ["Potato", 1, 25, 35],
  ["Tomato", 1, 30, 60],
  ["Green chilli", 100, 10, 15],
  ["Ginger", 100, 15, 25],
  ["Garlic", 100, 20, 35],
  ["Lemon", 4, 15, 25],
  ["Coriander", 1, 10, 15],
  ["Banana", 1, 50, 70],
  ["Apple", 1, 120, 180],
];
const RATION: [string, number, number, number][] = [
  ["Atta", 5, 220, 260],
  ["Rice", 5, 300, 380],
  ["Dal", 2, 240, 300],
  ["Cooking oil", 2, 270, 320],
  ["Sugar / Chini", 2, 85, 95],
  ["Tea patti", 1, 130, 160],
  ["Masala", 2, 90, 140],
  ["Besan", 1, 90, 110],
  ["Poha", 1, 50, 70],
  ["Biscuits", 4, 80, 120],
  ["Soap", 4, 120, 160],
  ["Detergent", 1, 110, 190],
  ["Toothpaste", 1, 90, 120],
];
const SMALL: [string, number, number, number][] = [
  ["Bread", 1, 40, 50],
  ["Eggs", 1, 80, 95],
  ["Maggi", 4, 56, 60],
  ["Namkeen", 1, 50, 80],
];
const EATING_OUT = ["Swiggy", "Zomato", "Haldiram's", "Domino's"];

function line(r: Rng, [name, qty, lo, hi]: [string, number, number, number], step = 5): DemoBillItem {
  const item = itemByName(name);
  return { item_id: item.id, qty, unit: item.default_unit, price_paise: rs(r.int(lo, hi, step)) };
}

const itemsTotal = (items: DemoBillItem[]) => items.reduce((sum, i) => sum + (i.price_paise ?? 0), 0);

type NewBill = {
  who: string;
  category: string;
  total: number | null;
  mode: PaymentMode;
  /** IST time it was logged, "HH:MM". */
  at: string;
  note?: string;
  items?: DemoBillItem[];
};

function billsOfDay(day: ISODate): NewBill[] {
  const out: NewBill[] = [];
  const dom = Number(day.slice(8));
  const dow = weekday(day);
  // One generator per topic and day, so changing one topic leaves the others alone.
  const on = (topic: string) => rng(`${topic} ${day}`);
  const week = (topic: string) => rng(`${topic} week ${addDays(day, -dow)}`);
  const minute = (r: Rng) => String(r.int(0, 59)).padStart(2, "0");

  // ---- fixed: rent and bills
  if (dom === 1) {
    out.push({ who: RAJESH, category: "Rent / EMI", total: rs(15000), mode: "upi", at: "09:05", note: "Ghar ka kiraya" });
  }
  if (dom === 10) {
    const r = on("electricity");
    out.push({
      who: RAJESH, category: "Bills (Bijli, Phone, Net)", total: rs(r.int(1150, 1950, 10)),
      mode: "upi", at: "11:20", note: "Bijli ka bill",
    });
  }
  if (dom === 12) {
    out.push({
      who: AARAV, category: "Bills (Bijli, Phone, Net)", total: rs(349),
      mode: "upi", at: "12:40", note: "Jio recharge",
    });
  }

  // ---- milk, almost every morning: two packets for ₹70, itemised about half the time
  const milk = on("milk");
  if (milk.chance(0.93)) {
    const items = [line(milk, ["Milk packet", 2, 70, 70])];
    if (milk.chance(0.12)) items.push(line(milk, ["Curd", 1, 35, 35]));
    if (milk.chance(0.07)) items.push(line(milk, ["Paneer", 1, 90, 95]));
    out.push({
      who: milk.chance(0.7) ? SUNITA : RAJESH, category: "Doodh & Dairy", total: itemsTotal(items),
      mode: milk.chance(0.5) ? "cash" : "upi", at: `07:${minute(milk)}`,
      items: items.length > 1 || milk.chance(0.5) ? items : [],
    });
  }

  // ---- sabzi, 3–4 fixed days a week
  const sabzi = on("sabzi");
  if ((week("sabzi").pick(SABZI_DAYS) as readonly number[]).includes(dow)) {
    const items = sabzi.sample(SABZI, sabzi.int(2, 5)).map((v) => line(sabzi, v));
    out.push({
      who: sabzi.chance(0.75) ? SUNITA : RAJESH, category: "Sabzi & Fruits", total: itemsTotal(items),
      mode: sabzi.chance(0.5) ? "cash" : "upi", at: `18:${minute(sabzi)}`,
      items: sabzi.chance(0.7) ? items : [],
    });
  }
  // Once a month somebody forgets the price.
  if (dom === 8) {
    const items = [line(sabzi, SABZI[0]), line(sabzi, SABZI[2])].map((i) => ({ ...i, price_paise: null }));
    out.push({
      who: RAJESH, category: "Sabzi & Fruits", total: null, mode: "cash", at: "20:15", note: "Price yaad nahi", items,
    });
  }

  // ---- ration, twice a month: a long bill, plus bits nobody listed
  if (dom === 3 || dom === 18) {
    const r = on("ration");
    const items = r.sample(RATION, r.int(7, 10)).map((v) => line(r, v));
    out.push({
      who: r.chance(0.6) ? SUNITA : RAJESH, category: "Ration / Groceries",
      total: itemsTotal(items) + rs(r.int(250, 700, 10)),
      mode: "upi", at: `17:${minute(r)}`, note: r.pick(["DMart", "Kirana store"]), items,
    });
  }
  // small top-ups: bread, eggs
  const small = on("small");
  if (small.chance(0.2)) {
    const items = [line(small, small.pick(SMALL), 1)];
    out.push({
      who: small.pick([SUNITA, AARAV]), category: "Ration / Groceries", total: itemsTotal(items),
      mode: "upi", at: `10:${minute(small)}`, items,
    });
  }

  // ---- eating out, once in most weeks, Friday to Sunday
  const treat = week("treat");
  const treatDay = treat.pick([4, 5, 6]);
  if (treat.chance(0.85) && dow === treatDay) {
    out.push({
      who: treat.pick([AARAV, RAJESH]), category: "Bahar Khana / Delivery", total: rs(treat.int(280, 820, 5)),
      mode: "upi", at: `21:${minute(treat)}`, note: treat.pick(EATING_OUT),
    });
  }

  // ---- getting around
  if (dow === 5) {
    const r = on("petrol");
    out.push({
      who: RAJESH, category: "Travel / Petrol", total: rs(r.int(300, 600, 50)),
      mode: "upi", at: `13:${minute(r)}`, note: "Petrol",
    });
  }
  const auto = on("auto");
  if (dow < 5 && auto.chance(0.25)) {
    out.push({
      who: AARAV, category: "Travel / Petrol", total: rs(auto.int(40, 120, 10)),
      mode: "cash", at: `16:${minute(auto)}`, note: "Auto",
    });
  }

  // ---- now and then
  const health = on("health");
  if (health.chance(0.07)) {
    out.push({
      who: SUNITA, category: "Health", total: rs(health.int(90, 480, 10)),
      mode: "cash", at: `19:${minute(health)}`, note: "Medical store",
    });
  }
  const shopping = on("shopping");
  if (shopping.chance(0.06)) {
    out.push({
      who: shopping.pick([SUNITA, AARAV]), category: "Shopping", total: rs(shopping.int(350, 1600, 50)),
      mode: "card", at: `15:${minute(shopping)}`,
    });
  }
  const other = on("other");
  if (other.chance(0.05)) {
    out.push({
      who: SUNITA, category: "Other", total: rs(other.int(50, 250, 10)),
      mode: "cash", at: `14:${minute(other)}`, note: other.pick(["Dhobi", "Darzi", "Gift"]),
    });
  }
  return out;
}

/** The demo's starting data as of `now`. Today's bills appear only once their time has passed. */
export function generateDemoDb(now: Date): DemoDb {
  const today = todayIST(now);
  const bills: DemoBill[] = [];

  for (let back = DAYS_BACK; back >= 0; back--) {
    const day = addDays(today, -back);
    billsOfDay(day).forEach((b, n) => {
      const created_at = `${day}T${b.at}:00+05:30`;
      if (Date.parse(created_at) > now.getTime()) return;
      bills.push({
        // A valid v4 UUID that says which bill it is: the date, then its place in the day.
        id: `${day.replaceAll("-", "")}-0000-4000-8000-${String(n + 1).padStart(12, "0")}`,
        added_by: b.who,
        spent_on: day,
        total_paise: b.total,
        category_id: categoryId(b.category),
        payment_mode: b.mode,
        note: b.note ?? null,
        created_at,
        deleted: false,
        items: b.items ?? [],
      });
    });
  }

  // No budget: the visitor sets one in the demo's Settings.
  return { myId: SUNITA, members: DEMO_MEMBERS, categories: DEMO_CATEGORIES, items: DEMO_ITEMS, bills, budgets: [] };
}
