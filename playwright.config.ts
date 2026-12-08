import { defineConfig, devices } from "@playwright/test";

const fixtures = process.env.E2E_FIXTURES === "1";
const baseURL =
  process.env.E2E_BASE_URL || (fixtures ? "http://127.0.0.1:3030" : "http://localhost:3000");
if (!["localhost", "127.0.0.1", "[::1]"].includes(new URL(baseURL).hostname)) {
  throw new Error("E2E runs are restricted to local test servers.");
}
const core =
  /(?:website|navigation|home|estimate|services|projects|admin|security|error-handling)\.spec\.ts/;
const mobile = /(?:website|navigation|home|estimate)\.spec\.ts/;

export default defineConfig({
  testDir: "./e2e",
  metadata: { projectData: fixtures ? "synthetic-loopback-fixtures" : "configured-AWS-read-only" },
  // Retain the installer tutorial, but do not run its external-site examples.
  testIgnore: "**/example.spec.ts",
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: 0,
  updateSnapshots: "none",
  workers: 1,
  timeout: 60000,
  webServer:
    process.env.CI || fixtures
      ? {
          command: fixtures
            ? "node e2e/fixtures/start-server.mjs"
            : `npm run start -- --hostname 127.0.0.1 --port ${new URL(baseURL).port || 3000}`,
          url: `${baseURL}/robots.txt`,
          env: { E2E_BASE_URL: baseURL, PROJECTS_READ_ONLY: "true" },
          reuseExistingServer: false,
          timeout: 120000,
        }
      : undefined,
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
