import { expect, test, type Page } from "@playwright/test";

/**
 * At 360px nothing to tap is smaller than 44×44, no text is under 12px, and the
 * font rules hold (serif ≥ 20px, weights 400–600, no italics).
 * Checked on every screen of /demo, and on the Add screen in each of its states.
 */

const MIN_TAP = 44;
const MIN_TEXT = 12;

test.beforeEach(async ({ context, page }) => {
  await context.addCookies([{ name: "rz_lang", value: "hinglish", url: "http://localhost:3000" }]);
  await page.addInitScript(() => localStorage.setItem("rz-splash", new Date().toDateString()));
});

/** Every visible tap target under 44×44, described so a failure says which one. */
async function smallTargets(page: Page) {
  return page.evaluate((min) => {
    const out: string[] = [];
    const els = document.querySelectorAll<HTMLElement>('button, input:not([type="hidden"]), [role="button"]');
    for (const el of els) {
      const style = getComputedStyle(el);
      if (style.visibility === "hidden" || style.display === "none") continue;
      const r = el.getBoundingClientRect();
      if (r.width === 0 && r.height === 0) continue; // not rendered
      // A radio or checkbox drawn invisible inside its <label>: the label is what you tap.
      const toggle = el instanceof HTMLInputElement && (el.type === "radio" || el.type === "checkbox");
      const label = toggle ? el.closest("label") : null;
      const box = label ? label.getBoundingClientRect() : r;
      // Visually hidden for screen readers only (sr-only): 1×1 and clipped.
      if (r.width <= 1 && r.height <= 1 && !label) continue;
      if (box.width < min - 0.5 || box.height < min - 0.5) {
        const name = el.getAttribute("aria-label") || el.textContent?.trim().slice(0, 30) || el.id || el.className.slice(0, 40);
        out.push(`${el.tagName.toLowerCase()} "${name}" ${Math.round(box.width)}×${Math.round(box.height)}`);
      }
    }
    return out;
  }, MIN_TAP);
}

/** Every visible piece of text under 12px. */
async function smallText(page: Page) {
  return page.evaluate((min) => {
    const out: string[] = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const text = node.textContent?.trim();
      const el = node.parentElement;
      if (!text || !el || el.closest("script, style, noscript")) continue;
      if (!el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
      const size = parseFloat(getComputedStyle(el).fontSize);
      if (size < min - 0.01) out.push(`"${text.slice(0, 30)}" ${size}px`);
    }
    return out;
  }, MIN_TEXT);
}

/**
 * Font rules: the serif never under 20px; weights only 400, 500, 600 (the
 * splash wordmark is the logo); no italics.
 */
async function badFonts(page: Page) {
  return page.evaluate(() => {
    const out: string[] = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const text = node.textContent?.trim();
      const el = node.parentElement;
      if (!text || !el || el.closest("script, style, noscript, .rz-splash-word")) continue;
      if (!el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
      const style = getComputedStyle(el);
      const size = parseFloat(style.fontSize);
      const what = `"${text.slice(0, 30)}"`;
      if (/Instrument[ _]Serif/.test(style.fontFamily) && size < 20) out.push(`${what} serif at ${size}px`);
      if (Number(style.fontWeight) > 600) out.push(`${what} weight ${style.fontWeight}`);
      if (style.fontStyle !== "normal") out.push(`${what} ${style.fontStyle}`);
    }
    return out;
  });
}

async function expectSizes(page: Page) {
  // Entrances (cards rising, digits) settle first, so boxes are measured at rest.
  await page.waitForTimeout(700);
  expect(await smallTargets(page), "tap targets under 44×44").toEqual([]);
  expect(await smallText(page), "text under 12px").toEqual([]);
  expect(await badFonts(page), "font rules").toEqual([]);
}

test("Add", async ({ page }) => {
  await page.goto("/demo");
  await expect(page.locator("#quick_text")).toBeVisible();
  await expectSizes(page);
});

test("Add, three cards (one without an amount)", async ({ page }) => {
  await page.goto("/demo");
  const box = page.locator("#quick_text");
  await expect(async () => {
    await box.fill("doodh 70, sabzi, petrol 500");
    await expect(page.getByRole("button", { name: "Samjho" })).toBeEnabled({ timeout: 500 });
  }).toPass();
  await box.press("Enter");
  await expect(page.locator("li.rz-card")).toHaveCount(3);
  await expectSizes(page);
});

test("Add, manual form", async ({ page }) => {
  await page.goto("/demo");
  await expect(async () => {
    await page.getByRole("button", { name: "Ya khud bharo" }).click();
    await expect(page.locator(".rz-save-bar")).toBeVisible({ timeout: 500 });
  }).toPass();
  await expectSizes(page);
});

for (const path of ["/demo/history", "/demo/insights"]) {
  test(path, async ({ page }) => {
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    await expectSizes(page);
  });
}

test("Settings with the budget form open", async ({ page }) => {
  await page.goto("/demo/settings");
  await expect(async () => {
    await page.getByRole("switch", { name: /Mahine ka budget/ }).click();
    await expect(page.locator("#budget_amount")).toBeVisible({ timeout: 500 });
  }).toPass();
  await expectSizes(page);
});

test("Add and Insights with a budget that is used up (header line, banner, bar)", async ({ page }) => {
  await page.goto("/demo");
  await expect(page.locator("#quick_text")).toBeVisible();
  await page.getByRole("link", { name: "Settings" }).click();
  await expect(async () => {
    await page.getByRole("switch", { name: /Mahine ka budget/ }).click();
    await expect(page.locator("#budget_amount")).toBeVisible({ timeout: 500 });
  }).toPass();
  await page.locator("#budget_amount").fill("100");
  await page.getByRole("button", { name: "Budget rakho" }).click();
  await page.getByRole("button", { name: "Wapas" }).click();
  await expect(page.getByText("budget poora ho gaya")).toBeVisible();
  await expectSizes(page);
  const line = await page.locator("#rz-header-budget a").boundingBox();
  // The 18px line is a 44px tap area (its ::before), checked here since links aren't in smallTargets.
  const area = await page.locator("#rz-header-budget a").evaluate((el) => {
    const s = getComputedStyle(el, "::before");
    return el.getBoundingClientRect().height - parseFloat(s.top) - parseFloat(s.bottom);
  });
  expect(line!.height).toBeGreaterThan(0);
  expect(area).toBeGreaterThanOrEqual(44);

  await page.locator("#rz-header-budget a").click();
  await expect(page.locator("#budget")).toBeVisible();
  await expectSizes(page);
});

for (const width of [320, 360]) {
  test(`demo header at ${width}px: the home's full name, the gear and Login fit`, async ({ page }) => {
    await page.setViewportSize({ width, height: 740 });
    await page.goto("/demo");
    const name = page.locator("header p.font-display");
    await expect(name).toHaveText("Sharma Family");
    expect(await name.evaluate((el) => el.scrollWidth <= el.clientWidth), "name is not cut").toBe(true);
    const gear = await page.getByRole("link", { name: "Settings" }).boundingBox();
    expect(gear!.width).toBeGreaterThanOrEqual(44);
    expect(gear!.height).toBeGreaterThanOrEqual(44);
    await expect(page.getByRole("link", { name: width < 340 ? "Login" : "Login karo", exact: true })).toBeVisible();
  });
}
