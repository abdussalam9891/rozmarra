import { expect, test, type Page } from "@playwright/test";

const LIGHT = { background: "rgb(247, 244, 238)", bar: "#8a1c1c" };
const DARK = { background: "rgb(26, 23, 20)", bar: "#1a1714" };

/** Every background the page has had, starting with the first frame that has a body. */
async function open(page: Page, stored?: string) {
  await page.addInitScript((theme) => {
    localStorage.setItem("rz-splash", new Date().toDateString());
    if (theme && !localStorage.getItem("rz-theme")) localStorage.setItem("rz-theme", theme);
    const seen: string[] = [];
    Object.assign(window, { seen });
    const look = () => {
      if (document.body) {
        const now = getComputedStyle(document.body).backgroundColor;
        if (seen.at(-1) !== now) seen.push(now);
      }
      requestAnimationFrame(look);
    };
    look();
  }, stored);
  await page.goto("/demo");
}

async function expectTheme(page: Page, theme: typeof LIGHT) {
  await expect(page.locator("body")).toHaveCSS("background-color", theme.background);
  // The first theme-color that applies is the one the phone uses.
  await expect.poll(() =>
    page.evaluate(() => {
      const metas = [...document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')];
      return metas.find((m) => !m.media || matchMedia(m.media).matches)?.content;
    }),
  ).toBe(theme.bar);
}

const seen = (page: Page) => page.evaluate(() => (window as unknown as { seen: string[] }).seen);

test("System follows the phone, also while the app is open", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await open(page);
  await expectTheme(page, DARK);
  await page.emulateMedia({ colorScheme: "light" });
  await expectTheme(page, LIGHT);
});

for (const [phone, stored, theme] of [
  ["light", "dark", DARK],
  ["dark", "light", LIGHT],
] as const) {
  test(`${stored} chosen on a ${phone} phone: no flash, and React keeps it`, async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    page.on("pageerror", (e) => errors.push(e.message));
    await page.emulateMedia({ colorScheme: phone });
    await open(page, stored);
    // React is running once typing turns the button on.
    await expect(async () => {
      await page.locator("#quick_text").fill("doodh 70");
      await expect(page.locator("#quick_text")).toHaveValue("doodh 70");
      await expect(page.getByRole("button", { name: /Read|Samjho/ })).toBeEnabled({ timeout: 500 });
    }).toPass();
    await expectTheme(page, theme);
    await page.getByRole("link", { name: "History" }).click();
    await page.waitForURL("**/demo/history");
    await expectTheme(page, theme);
    expect(await seen(page)).toEqual([theme.background]);
    expect(errors).toEqual([]);
  });
}

test("the cookie still works when localStorage was cleared", async ({ context, page }) => {
  await context.addCookies([{ name: "rz_theme", value: "dark", url: "http://localhost:3000" }]);
  await page.emulateMedia({ colorScheme: "light" });
  await open(page);
  await expectTheme(page, DARK);
});
