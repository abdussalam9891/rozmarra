import { expect, test, type Page } from "@playwright/test";

/**
 * Monthly budget on /demo: set in Settings, seen in the Add header and at the
 * top of Insights. The demo keeps everything in memory, so every step moves
 * inside the app (links, ←) instead of reloading.
 */

test.beforeEach(async ({ context, page }) => {
  await context.addCookies([{ name: "rz_lang", value: "hinglish", url: "http://localhost:3000" }]);
  await page.addInitScript(() => localStorage.setItem("rz-splash", new Date().toDateString()));
});

const budgetLine = (page: Page) => page.locator("#rz-header-budget a");
const budgetSwitch = (page: Page) => page.getByRole("switch", { name: /Mahine ka budget/ });

/** From Add, via the header gear: set the budget, then ← back to Add. */
async function setBudget(page: Page, rupees: string) {
  await page.getByRole("link", { name: "Settings" }).click();
  await expect(page).toHaveURL(/\/demo\/settings$/);
  if ((await budgetSwitch(page).getAttribute("aria-checked")) !== "true") {
    await expect(async () => {
      await budgetSwitch(page).click();
      await expect(page.locator("#budget_amount")).toBeVisible({ timeout: 500 });
    }).toPass();
  }
  await page.locator("#budget_amount").fill(rupees);
  await page.getByRole("button", { name: "Budget rakho" }).click();
  await expect(page.getByText(/^Budget ₹[\d,]+ rakh diya$/)).toBeVisible();
  await page.getByRole("button", { name: "Wapas" }).click();
  await expect(page).toHaveURL(/\/demo$/);
}

test("no budget: nothing in the header or on Insights", async ({ page }) => {
  await page.goto("/demo");
  await expect(page.locator("#quick_text")).toBeVisible();
  await expect(page.locator("#rz-header-budget")).toBeEmpty();
  await page.goto("/demo/insights");
  await expect(page.locator("main")).toBeVisible();
  await expect(page.locator("#budget")).toHaveCount(0);
});

test("setup suggests last month less 10%, and says what last month was", async ({ page }) => {
  await page.goto("/demo/settings");
  await expect(async () => {
    await budgetSwitch(page).click();
    await expect(page.locator("#budget_amount")).toBeVisible({ timeout: 500 });
  }).toPass();
  const last = page.getByText(/^Pichle mahine ₹[\d,]+ kharch hua$/);
  await expect(last).toBeVisible();
  const lastRupees = Number((await last.textContent())!.replace(/\D/g, ""));
  const suggested = Number((await page.locator("#budget_amount").inputValue()).replace(/\D/g, ""));
  expect(suggested).toBe(Math.floor((lastRupees * 0.9) / 500) * 500);

  // Counting monthly bills too: a bigger last month, a bigger suggestion.
  await page.getByRole("switch", { name: /Har mahine ke kharche bhi gino/ }).click();
  const withFixed = Number((await page.locator("#budget_amount").inputValue()).replace(/\D/g, ""));
  expect(withFixed).toBeGreaterThan(suggested);
});

test("set a budget: the header shows what's left and per day, and opens Insights at the bar", async ({ page }) => {
  await page.goto("/demo");
  await expect(page.locator("#quick_text")).toBeVisible();
  await setBudget(page, "1,00,000");

  await expect(budgetLine(page)).toHaveText(/^₹[\d,]+ bacha · roz ₹[\d,]+ tak$/);
  await expect(budgetLine(page)).not.toHaveCSS("color", "rgb(181, 71, 8)");
  // Well under budget: no banner.
  await expect(page.getByText("Theek hai")).toHaveCount(0);

  await budgetLine(page).click();
  await expect(page).toHaveURL(/\/demo\/insights#budget$/);
  const bar = page.locator("#budget");
  await expect(bar).toBeVisible();
  await expect(bar).toContainText("₹1,00,000 mein se");
  await expect(bar).toContainText("Aaj tak itna theek");
});

test("over budget: burnt orange, an encouraging banner that can be closed", async ({ page }) => {
  await page.goto("/demo");
  await expect(page.locator("#quick_text")).toBeVisible();
  await setBudget(page, "100");

  await expect(budgetLine(page)).toHaveText(/^₹[\d,]+ upar$/);
  await expect(budgetLine(page)).toHaveCSS("color", "rgb(181, 71, 8)");
  const banner = page.getByRole("status").filter({ hasText: "budget poora ho gaya" });
  await expect(banner).toBeVisible();
  await expect(banner).toContainText("Koi baat nahi");
  await banner.getByRole("button", { name: "Theek hai" }).click();
  await expect(banner).toHaveCount(0);
  // Closed for this month: it stays closed on the way back.
  await page.getByRole("link", { name: "Insights" }).click();
  await expect(page.locator("#budget")).toContainText("Koi baat nahi");
  await page.getByRole("link", { name: "Add" }).first().click();
  await expect(budgetLine(page)).toBeVisible();
  await expect(page.getByText("budget poora ho gaya")).toHaveCount(0);
});

test("switch it off: the header line goes", async ({ page }) => {
  await page.goto("/demo");
  await expect(page.locator("#quick_text")).toBeVisible();
  await setBudget(page, "50000");
  await expect(budgetLine(page)).toBeVisible();

  await page.getByRole("link", { name: "Settings" }).click();
  await expect(budgetSwitch(page)).toHaveAttribute("aria-checked", "true");
  await budgetSwitch(page).click();
  await expect(page.getByText("Budget band")).toBeVisible();
  await expect(budgetSwitch(page)).toHaveAttribute("aria-checked", "false");
  await page.getByRole("button", { name: "Wapas" }).click();
  await expect(page.locator("#quick_text")).toBeVisible();
  await expect(page.locator("#rz-header-budget")).toBeEmpty();
});
