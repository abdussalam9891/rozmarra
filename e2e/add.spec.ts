import { expect, test, type Locator, type Page } from "@playwright/test";

const TWENTY_FIVE = Array.from({ length: 25 }, (_, i) => `doodh ${i + 10}`).join(", ");

test.beforeEach(async ({ context, page }) => {
  await context.addCookies([{ name: "rz_lang", value: "hinglish", url: "http://localhost:3000" }]);
  // The launch screen covers everything for a second and a half.
  await page.addInitScript(() => localStorage.setItem("rz-splash", new Date().toDateString()));
  await page.goto("/demo");
});

const saveBar = (page: Page) => page.locator(".rz-save-bar");

async function understand(page: Page, text: string) {
  const box = page.locator("#quick_text");
  // Typed before React is ready, the text would be lost.
  await expect(async () => {
    await box.fill(text);
    await expect(page.getByRole("button", { name: "Samjho" })).toBeEnabled({ timeout: 500 });
  }).toPass();
  await box.press("Enter");
  await expect(page.locator("li.rz-card").first()).toBeVisible();
}

/** Scrolled to the very end, nothing of `last` is behind the Save bar. */
async function expectClearOfSaveBar(page: Page, last: Locator) {
  await expect(async () => {
    await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }));
    const [content, bar] = [await last.boundingBox(), await saveBar(page).boundingBox()];
    expect(content!.y + content!.height).toBeLessThanOrEqual(bar!.y);
  }).toPass({ timeout: 5000 });
}

for (const height of [740, 568]) {
  test.describe(`360x${height}`, () => {
    test.use({ viewport: { width: 360, height } });

    test("the last of 25 cards clears the Save bar", async ({ page }) => {
      await understand(page, TWENTY_FIVE);
      await expect(page.locator("li.rz-card")).toHaveCount(25);
      await expectClearOfSaveBar(page, page.locator("li.rz-card").last());
    });

    test("so does the last card when the bar also says why it can't save", async ({ page }) => {
      await understand(page, `sabzi, ${TWENTY_FIVE}`);
      await expect(saveBar(page)).toContainText("sabzi ka amount daalo");
      await expectClearOfSaveBar(page, page.locator("li.rz-card").last());
    });

    test("the end of the manual form clears the Save bar", async ({ page }) => {
      await expect(async () => {
        await page.getByRole("button", { name: "Ya khud bharo" }).click();
        await expect(saveBar(page)).toBeVisible({ timeout: 500 });
      }).toPass();
      await expectClearOfSaveBar(page, page.locator("#manual_form button:visible:not(.rz-save-bar *)").last());
    });
  });
}

test("tapping the reason goes to the card without an amount", async ({ page }) => {
  await understand(page, `${TWENTY_FIVE}, sabzi`);
  // The first missing amount is focused when the cards appear; start from the top instead.
  await page.evaluate(() => {
    (document.activeElement as HTMLElement | null)?.blur();
    window.scrollTo({ top: 0, behavior: "instant" });
  });
  await page.getByRole("button", { name: "sabzi ka amount daalo" }).click();
  const amount = page.locator("li.rz-card").last().getByLabel("Amount");
  await expect(amount).toBeFocused();
  await expect(amount).toBeInViewport();
});

test("Save without a category: one message, no outlined tiles", async ({ page }) => {
  await expect(async () => {
    await page.getByRole("button", { name: "Ya khud bharo" }).click();
    await expect(saveBar(page)).toBeVisible({ timeout: 500 });
  }).toPass();
  await page.locator("#manual_form input").first().fill("80");
  await saveBar(page).getByRole("button").click();
  const grid = page.locator(".rz-shake");
  await expect(grid).toHaveCount(1);
  await expect(grid.locator('[class*="ring-danger"]')).toHaveCount(0);
});
