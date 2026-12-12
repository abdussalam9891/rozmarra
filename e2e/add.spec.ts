import { expect, test, type Locator, type Page } from "@playwright/test";

// A different day each, so they stay 25 bills (the same category on one day becomes one).
const TWENTY_FIVE = Array.from({ length: 25 }, (_, i) => `${i + 1} din pehle doodh ${i + 10}`).join(", ");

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

test.describe("grouped card", () => {
  test.use({ viewport: { width: 360, height: 740 } });

  test("same category and day: one card; a missing price waits for it or for the sum", async ({ page }) => {
    await understand(page, "hari mirch 20, dhaniya, matar 40");
    const cards = page.locator("li.rz-card");
    await expect(cards).toHaveCount(1);
    await expect(cards.first()).toContainText("Hari mirch, Dhaniya, Matar");
    await expect(saveBar(page)).toContainText("dhaniya ka daam daalo, ya ₹60 hi rakho");
    await page.getByRole("button", { name: "₹60 hi sahi" }).click();
    await expect(saveBar(page).getByRole("button")).toHaveText("Save sab · ₹60");
    await expect(saveBar(page).getByRole("button")).not.toHaveAttribute("aria-disabled");
  });

  test("one amount for all: one ₹ kitna?, and Alag karo splits it", async ({ page }) => {
    await understand(page, "hari mirch dhaniya matar");
    const cards = page.locator("li.rz-card");
    await expect(cards).toHaveCount(1);
    await expect(cards.first().getByLabel("Amount")).toHaveCount(1);
    await cards.first().getByRole("button", { name: /3 cheezein dekho/ }).click();
    await page.getByRole("button", { name: "Alag karo" }).click();
    await expect(cards).toHaveCount(3);
  });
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

test.describe("deleting asks first", () => {
  const ask = (page: Page) => page.getByRole("alertdialog");
  const cards = (page: Page) => page.locator("li.rz-card");

  test("× on a card: keep, then delete, then Undo", async ({ page }) => {
    await understand(page, "doodh 70, sabzi 1200");
    await page.getByRole("button", { name: "sabzi hatao" }).click();
    await expect(ask(page)).toContainText("sabzi · ₹1,200");
    await expect(ask(page).getByRole("button", { name: "Rehne do" })).toBeFocused();
    await ask(page).getByRole("button", { name: "Rehne do" }).click();
    await expect(ask(page)).toHaveCount(0);
    await expect(cards(page)).toHaveCount(2);

    await page.getByRole("button", { name: "sabzi hatao" }).click();
    await ask(page).getByRole("button", { name: "Haan, delete" }).click();
    await expect(cards(page)).toHaveCount(1);
    await expect(ask(page)).toHaveCount(0);
    await page.getByRole("button", { name: "Undo" }).click();
    await expect(cards(page)).toHaveCount(2);
  });

  test("a swipe asks too, and the card slides back", async ({ page }) => {
    await understand(page, "doodh 70, sabzi 120");
    await page.waitForTimeout(500); // the cards' own entrance
    const box = (await cards(page).last().boundingBox())!;
    const touch = await page.context().newCDPSession(page);
    const at = (x: number) => [{ x, y: box.y + box.height / 2 }];
    await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: at(280) });
    for (let x = 260; x >= 120; x -= 20) await touch.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: at(x) });
    await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await expect(ask(page)).toContainText("sabzi · ₹120");
    await ask(page).getByRole("button", { name: "Rehne do" }).click();
    await expect(cards(page)).toHaveCount(2);
    await expect(cards(page).last().getByLabel("Kya liya?")).toBeInViewport({ ratio: 1 });
  });

  test("a saved expense in History", async ({ page }) => {
    await page.goto("/demo/history");
    const rows = page.getByRole("button").filter({ hasText: "Bread" });
    const before = await rows.count();
    await expect(async () => {
      await rows.first().click();
      await expect(page.getByRole("button", { name: "Delete" })).toBeVisible({ timeout: 500 });
    }).toPass();
    await page.getByRole("button", { name: "Delete" }).click();
    await expect(ask(page)).toContainText("Bread · ₹");
    await ask(page).getByRole("button", { name: "Rehne do" }).click();
    await expect(ask(page)).toHaveCount(0);
    await page.getByRole("button", { name: "Delete" }).click();
    await ask(page).getByRole("button", { name: "Haan, delete" }).click();
    await expect(ask(page)).toHaveCount(0);
    await expect(rows).toHaveCount(before - 1);
    await page.getByRole("button", { name: "Undo" }).click();
    await expect(rows).toHaveCount(before);
  });
});
