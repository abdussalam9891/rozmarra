import { describe, expect, it } from "vitest";
import { english } from "./i18n/english";
import { hinglish } from "./i18n/hinglish";
import type { InsightCategory, MonthInsights } from "./insights";
import { monthSummaryText, SHARE_MAX_CATEGORIES, whatsAppSummaryUrl } from "./insights-share";

const cat = (over: Partial<InsightCategory>): InsightCategory => ({
  category_id: over.name ?? "x",
  name: "x",
  emoji: "🛒",
  is_fixed: false,
  is_other: false,
  sort_order: 1,
  total_paise: 0,
  prev_total_paise: 0,
  itemised_paise: 0,
  bill_count: 1,
  ...over,
});

const data: MonthInsights = {
  month: "2026-12-01",
  total_paise: 2_500_000,
  prev_total_paise: 2_000_000,
  compare_days: 13,
  fixed_paise: 1_500_000,
  variable_paise: 1_000_000,
  bill_count: 42,
  price_missing_count: 2,
  categories: [
    cat({ name: "Ration / Groceries", total_paise: 600_000, prev_total_paise: 500_000, sort_order: 1 }),
    cat({ name: "Rent / EMI", emoji: "🏠", is_fixed: true, total_paise: 1_500_000, prev_total_paise: 1_500_000 }),
    cat({ name: "Doodh & Dairy", emoji: "🥛", total_paise: 400_000, sort_order: 2 }),
    cat({ name: "Travel", total_paise: 0 }),
  ],
  top_items: [
    { item_id: "1", name: "Milk", emoji: "🥛", image_url: null, times: 30, qty: 30, total_paise: 180_000 },
    { item_id: "2", name: "Bread", emoji: "🍞", image_url: null, times: 4, qty: 4, total_paise: 0 },
  ],
  members: [
    { user_id: "a", display_name: "Abdus", total_paise: 2_000_000, bill_count: 30 },
    { user_id: "b", display_name: " ", total_paise: 500_000, bill_count: 12 },
  ],
};

const opts = { spaceName: "Salam Family", month: "2026-12", isCurrent: true };

describe("monthSummaryText", () => {
  it("a past month compares whole months", () => {
    const text = monthSummaryText(hinglish, { ...data, compare_days: null }, { ...opts, month: "2026-11", isCurrent: false });
    expect(text).toContain("October mein ₹20,000 tha (↑25%)");
    expect(monthSummaryText(english, { ...data, compare_days: null }, { ...opts, month: "2026-11", isCurrent: false })).toContain(
      "October: ₹20,000 (↑25%)",
    );
  });

  it("builds the full Hinglish summary", () => {
    expect(monthSummaryText(hinglish, data, opts)).toBe(
      [
        "📊 *Salam Family · December 2026 (aaj tak)*",
        "",
        "💰 *Total: ₹25,000*",
        "November ke pehle 13 din mein ₹20,000 tha (↑25%)",
        "🧾 42 entries likhi gayi",
        "",
        "📌 Har mahine ke (rent, bills, fees): ₹15,000 (60%)",
        "🛍️ Roz ke kharche: ₹10,000 (40%)",
        "",
        "*Category se:*",
        "🏠 Rent: ₹15,000 (60%) · utna hi",
        "🛒 Ration: ₹6,000 (24%) · ↑20%",
        "🥛 Doodh & Dairy: ₹4,000 (16%) · naya",
        "",
        "*Sabse zyada liye gaye:*",
        "🥛 Milk: 30 baar · ₹1,800",
        "🍞 Bread: 4 baar",
        "",
        "*Kisne kitna likha:*",
        "👤 Abdus: ₹20,000 (30 entries)",
        "👤 Koi: ₹5,000 (12 entries)",
        "",
        "⚠️ 2 entries ka daam abhi nahi dala, ye total mein nahi gine.",
      ].join("\n"),
    );
  });

  it("leaves out what doesn't apply: past month, no last month, one member, nothing missing", () => {
    const text = monthSummaryText(
      english,
      { ...data, prev_total_paise: 0, price_missing_count: 0, members: data.members.slice(0, 1), top_items: [] },
      { ...opts, isCurrent: false },
    );
    expect(text.startsWith("📊 *Salam Family · December 2026*\n")).toBe(true);
    expect(text).not.toMatch(/Last month|Who logged|Most bought|no price/);
    expect(text).toContain("🧾 42 entries logged");
  });

  it("caps the category list and says how many more", () => {
    const many = Array.from({ length: SHARE_MAX_CATEGORIES + 3 }, (_, i) =>
      cat({ name: `C${i}`, total_paise: 1000 * (i + 1) }),
    );
    const text = monthSummaryText(english, { ...data, categories: many }, opts);
    expect(text).toContain("…and 3 more categories");
    expect(text).not.toContain("C0:");
  });
});

describe("whatsAppSummaryUrl", () => {
  it("appends the link and encodes everything", () => {
    const url = whatsAppSummaryUrl(english, "Total: ₹70", "https://x.app/insights?month=2026-12");
    expect(url.startsWith("https://wa.me/?text=")).toBe(true);
    expect(decodeURIComponent(url.slice(20))).toBe(
      "Total: ₹70\n\nSee it all on Rozmarra: https://x.app/insights?month=2026-12",
    );
  });
});
