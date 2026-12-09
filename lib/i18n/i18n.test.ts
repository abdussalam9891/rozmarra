import { describe, expect, it } from "vitest";
import { dayLabel } from "@/lib/dates";
import { whatsAppInviteUrl } from "@/lib/invite";
import { DEFAULT_LANG, DEFAULT_THEME, THEMES, THEME_HEX, parseLang, parseTheme } from "@/lib/prefs";
import { english } from "./english";
import { hinglish } from "./hinglish";
import { displayName, errText, getDict } from "./index";

/** All leaf paths of a dictionary, e.g. "add.amountLabel". */
function paths(obj: object, prefix = ""): string[] {
  return Object.entries(obj).flatMap(([k, v]) =>
    v && typeof v === "object" && !Array.isArray(v) && k !== "names"
      ? paths(v, `${prefix}${k}.`)
      : [`${prefix}${k}`],
  );
}

describe("dictionaries", () => {
  it("English has exactly the Hinglish keys", () => {
    expect(paths(english).sort()).toEqual(paths(hinglish).sort());
  });

  it("has no empty strings (except deliberate sentence fragments)", () => {
    const allowedEmpty = new Set(["login.sentBefore"]);
    for (const dict of [hinglish, english]) {
      for (const p of paths(dict)) {
        const value = p.split(".").reduce<unknown>((o, k) => (o as Record<string, unknown>)[k], dict);
        if (typeof value === "string" && !allowedEmpty.has(p)) expect(value, p).not.toBe("");
      }
    }
  });
});

describe("prefs", () => {
  it("falls back to defaults for missing or unknown values", () => {
    expect(parseLang(undefined)).toBe(DEFAULT_LANG);
    expect(parseLang("french")).toBe(DEFAULT_LANG);
    expect(parseLang("english")).toBe("english");
    expect(parseTheme(null)).toBe(DEFAULT_THEME);
    expect(parseTheme("<script>")).toBe(DEFAULT_THEME);
    expect(parseTheme("pink")).toBe("pink");
  });

  it("has a colour for every theme", () => {
    for (const th of THEMES) expect(THEME_HEX[th]).toMatch(/^#[0-9a-f]{6}$/);
  });
});

describe("errText", () => {
  it("translates error codes and passes other text through", () => {
    expect(errText(getDict("english"), "categoryRequired")).toBe("Pick a category");
    expect(errText(getDict("hinglish"), "categoryRequired")).toBe("Category chuno");
    expect(errText(getDict("english"), "Some server text")).toBe("Some server text");
    expect(errText(getDict("english"), "toString")).toBe("toString");
  });
});

describe("displayName", () => {
  it("gives English names for built-in categories only in English", () => {
    expect(displayName(getDict("english"), "Sabzi & Fruits")).toBe("Vegetables & Fruits");
    expect(displayName(getDict("hinglish"), "Sabzi & Fruits")).toBe("Sabzi & Fruits");
    expect(displayName(getDict("english"), "Kurkure")).toBe("Kurkure");
  });
});

describe("language-aware helpers", () => {
  it("dayLabel uses the given today/yesterday words", () => {
    const words = { today: "Today", yesterday: "Yesterday" };
    expect(dayLabel("2026-12-06", "2026-12-06", words)).toBe("Today");
    expect(dayLabel("2026-12-05", "2026-12-06", words)).toBe("Yesterday");
    expect(dayLabel("2026-12-06", "2026-12-06")).toBe("Aaj");
  });

  it("invite message follows the language", () => {
    const text = (lang: "hinglish" | "english") =>
      new URL(whatsAppInviteUrl("Home", "AB3K9Z", "https://x.test", lang)).searchParams.get("text");
    expect(text("english")).toContain("Enter the invite code: AB3K9Z");
    expect(text("hinglish")).toContain("Invite code daalo: AB3K9Z");
  });
});
