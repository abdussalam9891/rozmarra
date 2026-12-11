import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { dayLabel, monthLabel } from "@/lib/dates";
import { whatsAppInviteUrl } from "@/lib/invite";
import { DEFAULT_LANG, DEFAULT_THEME, LANGS, THEMES, THEME_HEX, parseLang, parseTheme } from "@/lib/prefs";
import { hinglish } from "./hinglish";
import { allNames, displayName, errText, getDict, storedNamesMatching } from "./index";
import { MAX_TEXT } from "@/lib/parse/types";
import { namedProvider } from "@/lib/ai/config";
import { getPrivacyCopy, PRIVACY_COPY } from "./privacy";

/** All leaf paths of a dictionary, e.g. "add.amountLabel". */
function paths(obj: object, prefix = ""): string[] {
  return Object.entries(obj).flatMap(([k, v]) =>
    v && typeof v === "object" && !Array.isArray(v) && k !== "names"
      ? paths(v, `${prefix}${k}.`)
      : [`${prefix}${k}`],
  );
}

describe("dictionaries", () => {
  it.each(LANGS)("%s has exactly the Hinglish keys", (lang) => {
    expect(paths(getDict(lang)).sort()).toEqual(paths(hinglish).sort());
  });

  it.each(LANGS)("%s has every day and month", (lang) => {
    const { weekdays, monthsShort, monthsLong } = getDict(lang).dates;
    expect([weekdays, monthsShort, monthsLong].map((l) => new Set(l).size)).toEqual([7, 12, 12]);
  });

  // [language, its Unicode script]: catches text left in, or pasted from, another language.
  const SCRIPTS = [
    ["hindi", "Devanagari"],
  ] as const;
  it.each(SCRIPTS)("%s uses only the %s script", (lang, script) => {
    const text = (v: unknown): string =>
      typeof v === "string"
        ? v
        : typeof v === "function"
          ? String(v(1, "x", "x")) + String(v(2, "x", "x"))
          : v && typeof v === "object"
            ? Object.values(v).map(text).join(" ")
            : "";
    const all = text(getDict(lang)) + text(PRIVACY_COPY[lang]);
    // Every Indic letter or vowel sign must belong to this language (। and ॥ are shared).
    const foreign = [...all].filter(
      (c) => /[\u0900-\u0DFF]/u.test(c) && !/[।॥]/u.test(c) && !new RegExp(`\\p{Script=${script}}`, "u").test(c),
    );
    expect(foreign).toEqual([]);
  });

  it("names every built-in category and item in Hindi", () => {
    const sql = readFileSync("supabase/migrations/20261206183144_seed_globals.sql", "utf8");
    const cats = [...sql.matchAll(/\(null, '([^']+)'/g)].map((m) => m[1]);
    const items = [...sql.matchAll(/^ {2}\('([^']+)', +'[^']+', +'[a-z]+', /gm)].map((m) => m[1]);
    expect([cats.length, items.length]).toEqual([11, 40]);
    for (const [lang] of SCRIPTS) {
      expect(Object.keys(getDict(lang).names).sort(), lang).toEqual([...cats, ...items].sort());
    }
  });

  it("has the same privacy sections and points in every language", () => {
    const shape = (l: (typeof LANGS)[number]) => PRIVACY_COPY[l].sections.map((s) => s.points.length);
    for (const lang of LANGS) expect(shape(lang), lang).toEqual(shape("hinglish"));
  });

  it("the privacy page names the AI company that LLM_PROVIDER sets, in every language", () => {
    const page = (lang: (typeof LANGS)[number], LLM_PROVIDER?: string) =>
      getPrivacyCopy(lang, namedProvider({ LLM_PROVIDER })).sections.flatMap((s) => s.points).join("\n");
    for (const lang of LANGS) {
      expect(page(lang, "gemini"), lang).toContain("Google Gemini");
      expect(page(lang, "gemini"), lang).toMatch(/reviewers|रिव्यूअर/);
      expect(page(lang, "gemini"), lang).not.toContain("Anthropic");
      for (const other of ["anthropic", undefined]) {
        expect(page(lang, other), lang).toContain("Anthropic");
        expect(page(lang, other), lang).not.toContain("Gemini");
      }
      expect(page(lang, "gemini"), lang).not.toContain("{ai}");
    }
  });

  it("has no empty strings (except deliberate sentence fragments)", () => {
    const allowedEmpty = new Set(["login.sentBefore"]);
    for (const dict of LANGS.map(getDict)) {
      for (const p of paths(dict)) {
        const value = p.split(".").reduce<unknown>((o, k) => (o as Record<string, unknown>)[k], dict);
        if (typeof value === "string" && !allowedEmpty.has(p)) expect(value, p).not.toBe("");
      }
    }
  });
});

it("the too-long message says the real limit in every language", () => {
  for (const lang of LANGS) expect(getDict(lang).add.quickTooLong, lang).toContain(String(MAX_TEXT));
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
    expect(errText(getDict("english"), "categoryRequired")).toBe("What was it for? Pick one");
    expect(errText(getDict("hinglish"), "categoryRequired")).toBe("Kis cheez pe? Ek chuno");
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

describe("finding built-in names across languages", () => {
  it("maps what was typed, in any language, to the stored names", () => {
    expect(storedNamesMatching("दूध")).toEqual(["Doodh & Dairy", "Milk packet"]);
    expect(storedNamesMatching("चावल")).toEqual(["Rice"]);
    expect(storedNamesMatching("ELECTRICITY")).toEqual(["Bills (Bijli, Phone, Net)"]);
    expect(storedNamesMatching("  ")).toEqual([]);
  });

  it("lists a built-in item's names, and nothing for a custom one", () => {
    expect(allNames("Rice")).toEqual(["Rice", "चावल"]);
    expect(allNames("Kurkure")).toEqual([]);
  });
});

describe("language-aware helpers", () => {
  it("dates use the language's own names", () => {
    const t = getDict("hindi");
    expect(dayLabel("2026-12-04", "2026-12-06", t.common, t.dates)).toBe("शुक्र, 4 दिस");
    expect(monthLabel("2026-12", t.dates)).toBe("दिसंबर 2026");
  });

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
