import { defineConfig, devices } from "@playwright/test";

/** Runs in CI on a build made with test data. See .github/workflows/ci.yml. */
export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: { baseURL: "http://localhost:3100", trace: "retain-on-failure" },
  projects: [
    { name: "phone", use: { ...devices["Desktop Chrome"], viewport: { width: 360, height: 740 }, hasTouch: true } },
    { name: "tablet", use: { ...devices["Desktop Chrome"], viewport: { width: 768, height: 1024 } } },
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
  ],
  webServer: {
    command: "npm run start -- -p 3100", url: "http://localhost:3100/api/health", reuseExistingServer: !process.env.CI,
    env: { CHALKSEEK_DATA_DIR: "tests/fixtures/data" },
  },
});
