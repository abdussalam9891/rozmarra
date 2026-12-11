import { defineConfig } from "@playwright/test";

/**
 * Layout checks in a real browser, on /demo: no login, nothing is saved anywhere.
 * Uses the Chrome that is already installed, and the dev server if it is running.
 */
export default defineConfig({
  testDir: "e2e",
  outputDir: "test-results",
  fullyParallel: true,
  workers: 3,
  reporter: "list",
  use: {
    baseURL: "http://localhost:3000",
    channel: "chrome",
    viewport: { width: 360, height: 740 },
    isMobile: true,
    hasTouch: true,
    timezoneId: "Asia/Kolkata",
  },
  webServer: { command: "npm run dev", url: "http://localhost:3000/demo", reuseExistingServer: true, timeout: 120_000 },
});
