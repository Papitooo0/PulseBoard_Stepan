import { defineConfig } from "@playwright/test";

// The tests reset the demo data. To keep the local database untouched, run them
// against a separate copy: E2E_BASE_URL, E2E_API_BASE_URL and DB_PATH.
const baseURL = process.env.E2E_BASE_URL || "http://localhost:3000";

export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 60_000,
  expect: { timeout: 10_000 },
  retries: 0,
  use: {
    baseURL,
    headless: true,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "retain-on-failure"
  },
  webServer: {
    command: "npm run start:e2e",
    url: baseURL,
    reuseExistingServer: true,
    timeout: 120_000
  }
});

