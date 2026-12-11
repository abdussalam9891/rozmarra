import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import manifest from "@/app/manifest";
import { BRAND_RED, PAPER } from "./brand";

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

const all = tokens(":root");

it.each([
  ["--ink", "--paper"],
  ["--ink", "--surface"],
  ["--ink", "--sunk"],
  ["--ink-2", "--paper"],
  ["--ink-2", "--surface"],
  ["--ink-2", "--sunk"],
  ["--paper", "--ink"],
  // Red buttons, the active tab, selected tiles and chips.
  ["--primary-foreground", "--brand"],
  ["--paper", "--brand"],
  // Haldi: dark text on it, and itself only on ink (Undo in a toast).
  ["--gold-ink", "--gold"],
  ["--gold", "--ink"],
  // Errors: burnt orange on every light background, and as the swipe-to-delete fill.
  ["--danger", "--paper"],
  ["--danger", "--surface"],
  ["--primary-foreground", "--danger"],
  ["--danger-on-ink", "--ink"],
  ["--notice-ink", "--notice"],
])("%s on %s is readable (4.5:1)", (text, background) => {
  expect(contrast(hexOf(all, text), hexOf(all, background))).toBeGreaterThanOrEqual(4.5);
});

it("delete buttons: danger text on its own 8% tint over a card is readable", () => {
  const mix = (i: number) => {
    const at = (token: string) => parseInt(hexOf(all, token).slice(i, i + 2), 16);
    return Math.round(at("--surface") * 0.92 + at("--danger") * 0.08).toString(16).padStart(2, "0");
  };
  expect(contrast(hexOf(all, "--danger"), `#${mix(1)}${mix(3)}${mix(5)}`)).toBeGreaterThanOrEqual(4.5);
});

it("lib/brand.ts, the manifest and the logo have the same colours as the CSS", () => {
  expect([BRAND_RED, PAPER]).toEqual([hexOf(all, "--brand"), hexOf(all, "--paper")]);
  expect(manifest()).toMatchObject({ theme_color: BRAND_RED, background_color: PAPER });
  const logo = new Set(readFileSync("public/icons/icon.svg", "utf8").match(/#[0-9a-f]{6}/gi));
  expect([...logo].sort()).toEqual([BRAND_RED, hexOf(all, "--gold"), PAPER].sort());
});
