import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import manifest from "@/app/manifest";
import { BRAND_RED, PAPER, PAPER_DARK } from "./brand";

const css = readFileSync("app/globals.css", "utf8");

/** The plain tokens of one rule, e.g. { "--ink": "#14201a", "--gold-ink": "var(--ink)" }. */
function tokens(selector: string): Record<string, string> {
  const start = css.indexOf(`\n${selector} {`);
  const body = css.slice(start, css.indexOf("\n}", start));
  return Object.fromEntries([...body.matchAll(/^\s*(--[\w-]+):\s*([^;]+);/gm)].map((m) => [m[1], m[2]]));
}

function hexOf(all: Record<string, string>, token: string): string {
  const value = all[token];
  const ref = /^var\((--[\w-]+)\)$/.exec(value ?? "");
  return ref ? hexOf(all, ref[1]) : value;
}

function contrast(a: string, b: string): number {
  const light = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [hi, lo] = [light(a), light(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** Colour `top` at `share` over `base`, as color-mix(in srgb) with transparent gives. */
function tint(top: string, base: string, share: number): string {
  const mixed = [1, 3, 5].map((i) => {
    const at = (hex: string) => parseInt(hex.slice(i, i + 2), 16);
    return Math.round(at(top) * share + at(base) * (1 - share)).toString(16).padStart(2, "0");
  });
  return `#${mixed.join("")}`;
}

const light = tokens(":root");
// Dark only lists what differs; the rest comes from light, as in the browser.
const dark = { ...light, ...tokens(':root[data-theme="dark"]') };

describe.each([
  ["light", light],
  ["dark", dark],
])("%s", (_, all) => {
  it.each([
    ["--ink", "--paper"],
    ["--ink", "--surface"],
    ["--ink", "--sunk"],
    ["--ink", "--raised"],
    ["--ink-2", "--paper"],
    ["--ink-2", "--surface"],
    ["--ink-2", "--sunk"],
    ["--paper", "--ink"],
    // Red buttons, the active tab, selected tiles and chips.
    ["--primary-foreground", "--brand"],
    // Red as text and icons.
    ["--brand-ink", "--paper"],
    ["--brand-ink", "--surface"],
    // Haldi as a fill takes dark text.
    ["--gold-ink", "--gold"],
    // Toasts: the text, Undo in haldi, the error icon.
    ["--toast-ink", "--toast"],
    ["--gold", "--toast"],
    ["--toast-danger", "--toast"],
    // Errors: burnt orange as text, and as the swipe-to-delete and "Yes, delete" fill.
    ["--danger", "--paper"],
    ["--danger", "--surface"],
    ["--danger-foreground", "--danger"],
    ["--notice-ink", "--notice"],
    // Items against the total: ✓ and "price missing".
    ["--up-ink", "--sunk"],
    ["--down-ink", "--sunk"],
  ])("%s on %s is readable (4.5:1)", (text, background) => {
    expect(contrast(hexOf(all, text), hexOf(all, background))).toBeGreaterThanOrEqual(4.5);
  });

  it.each([
    ["--danger", "--danger", "--surface", 0.08], // Delete in the bill sheet
    ["--up-ink", "--up", "--surface", 0.1], // "price missing"
    ["--up-ink", "--up", "--paper", 0.1], // ↑ against last month
    ["--down-ink", "--down", "--paper", 0.1],
  ])("%s on a tint of %s over %s is readable", (text, top, base, share) => {
    const background = tint(hexOf(all, top), hexOf(all, base), share);
    expect(contrast(hexOf(all, text), background)).toBeGreaterThanOrEqual(4.5);
  });

  it("Insights bars stand out from the card (3:1)", () => {
    const bars = Object.keys(all).filter((token) => token.startsWith("--cat-"));
    expect(bars).toHaveLength(11);
    for (const bar of [...bars, "--brand-ink"]) {
      expect(contrast(hexOf(all, bar), hexOf(all, "--surface")), bar).toBeGreaterThanOrEqual(3);
    }
  });
});

it("lib/brand.ts, the manifest and the logo have the same colours as the CSS", () => {
  expect([BRAND_RED, PAPER, PAPER_DARK]).toEqual([
    hexOf(light, "--brand"),
    hexOf(light, "--paper"),
    hexOf(dark, "--paper"),
  ]);
  expect(manifest()).toMatchObject({ theme_color: BRAND_RED, background_color: PAPER });
  const logo = new Set(readFileSync("public/icons/icon.svg", "utf8").match(/#[0-9a-f]{6}/gi));
  expect([...logo].sort()).toEqual([BRAND_RED, hexOf(light, "--gold"), PAPER].sort());
});
