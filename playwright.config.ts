import { defineConfig, devices } from "@playwright/test";

const baseURL = process.env.E2E_BASE_URL || "http://localhost:3000";
if (!["localhost", "127.0.0.1", "[::1]"].includes(new URL(baseURL).hostname)) {
  throw new Error("E2E runs are restricted to local test servers.");
}
const core =
  /(?:website|navigation|home|estimate|services|projects|admin|security|error-handling)\.spec\.ts/;
const mobile = /(?:website|navigation|home|estimate)\.spec\.ts/;

export default defineConfig({
  testDir: "./e2e",
  // Retain the installer tutorial, but do not run its external-site examples.
  testIgnore: "**/example.spec.ts",
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: 0,
  updateSnapshots: "none",
  workers: 1,
  timeout: 60000,
  reporter: [
    ["list"],
    ["html", { open: "never" }],
    ["json", { outputFile: "test-results/results.json" }],
  ],
  use: {
    baseURL,
    screenshot: "only-on-failure",
    reducedMotion: "reduce",
    serviceWorkers: "block",
    trace: "retain-on-failure",
  },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "firefox", testMatch: core, use: { ...devices["Desktop Firefox"] } },
    { name: "webkit", testMatch: core, use: { ...devices["Desktop Safari"] } },
    { name: "android", testMatch: mobile, use: { ...devices["Pixel 5"] } },
    {
      name: "iphone",
      testMatch: mobile,
      use: { ...devices["iPhone 13"], defaultBrowserType: "webkit" },
    },
  ],
});
