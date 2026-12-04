import { test, expect } from "./helpers/safe-test";

for (const path of ["/", "/projects", "/contact"]) {
  test(`${path}: local timing and transfer inventory @performance`, async ({ page }, info) => {
    await page.addInitScript(() => {
      const metrics = { lcp: 0, cls: 0 };
      Object.assign(window, { __metrics: metrics });
      new PerformanceObserver((list) => {
        for (const e of list.getEntries()) metrics.lcp = e.startTime;
      }).observe({ type: "largest-contentful-paint", buffered: true });
      new PerformanceObserver((list) => {
        for (const e of list.getEntries()) {
          const s = e as PerformanceEntry & { hadRecentInput: boolean; value: number };
          if (!s.hadRecentInput) metrics.cls += s.value;
        }
      }).observe({ type: "layout-shift", buffered: true });
    });
    await page.goto(path);
    await page.evaluate(() => document.fonts.ready);
    const result = await page.evaluate(() => ({
      navigation: performance.getEntriesByType("navigation").map((e) => e.toJSON()),
      resources: performance.getEntriesByType("resource").map((e) => e.toJSON()),
      metrics: (window as unknown as { __metrics: unknown }).__metrics,
    }));
    await info.attach("local-performance", {
      body: JSON.stringify(result, null, 2),
      contentType: "application/json",
    });
    expect(result.navigation.length).toBe(1);
    info.annotations.push({
      type: "informational",
      description:
        "Local dev timing with intercepted/cached resources; not production CWV or Amplify billing measurement.",
    });
  });
}
