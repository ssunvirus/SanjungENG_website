import { test, expect } from "./helpers/safe-test";

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.addInitScript(() => {
    const frames = new Set<number>();
    const intervals = new Map<number, number>();
    const raf = window.requestAnimationFrame.bind(window);
    const cancel = window.cancelAnimationFrame.bind(window);
    const interval = window.setInterval.bind(window);
    const clear = window.clearInterval.bind(window);
    window.requestAnimationFrame = (callback) => {
      const tracked = callback.toString().includes("scrollLeft");
      const id = raf((time) => {
        frames.delete(id);
        callback(time);
      });
      if (tracked) frames.add(id);
      return id;
    };
    window.cancelAnimationFrame = (id) => {
      frames.delete(id);
      cancel(id);
    };
    window.setInterval = ((handler: TimerHandler, delay?: number, ...args: unknown[]) => {
      const id = interval(handler, delay, ...args);
      if (delay === 1800 || delay === 5000) intervals.set(id, delay);
      return id;
    }) as typeof window.setInterval;
    window.clearInterval = (id) => {
      if (typeof id === "number") intervals.delete(id);
      clear(id);
    };
    Object.assign(window, { __autoplayWork: { frames, intervals } });
  });
});

function work(page: import("@playwright/test").Page, delay?: number) {
  return page.evaluate((delay) => {
    const state = (
      window as typeof window & {
        __autoplayWork: { frames: Set<number>; intervals: Map<number, number> };
      }
    ).__autoplayWork;
    return delay === undefined
      ? state.frames.size
      : [...state.intervals.values()].filter((value) => value === delay).length;
  }, delay);
}

test("PC project scrolling stops its frame loop outside the viewport", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  const track = page.locator("#project-cards");
  await expect(track).toBeAttached();
  await expect.poll(() => work(page)).toBe(0);
  await track.scrollIntoViewIfNeeded();
  await expect.poll(() => work(page)).toBe(1);
  const start = await track.evaluate((element) => element.scrollLeft);
  await expect
    .poll(() => track.evaluate((element) => element.scrollLeft))
    .toBeGreaterThan(start + 2);
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await expect.poll(() => work(page)).toBe(0);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect.poll(() => work(page)).toBe(0);
});

test("removal photos pause when offscreen or motion is reduced; manual selection still works", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/solutions");
  await expect.poll(() => work(page, 5000)).toBe(0);
  const gallery = page.locator("figure[aria-roledescription]");
  await gallery.scrollIntoViewIfNeeded();
  await expect.poll(() => work(page, 5000)).toBe(1);
  await gallery.getByRole("button").nth(1).click();
  await expect(gallery.getByRole("button").nth(1)).toHaveAttribute("aria-current", "true");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(() => work(page, 5000)).toBe(0);
  await gallery.getByRole("button").nth(2).click();
  await expect(gallery.getByRole("button").nth(2)).toHaveAttribute("aria-current", "true");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect.poll(() => work(page, 5000)).toBe(1);
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await expect.poll(() => work(page, 5000)).toBe(0);
});

test("cleaning desktop photos do not run on mobile and still advance when visible on PC", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/solutions");
  await page.locator("#chiller-cleaning-heading").scrollIntoViewIfNeeded();
  await expect.poll(() => work(page, 5000)).toBe(0);
  await page.setViewportSize({ width: 1440, height: 900 });
  const photo = page.locator("#cleaning-step-photo");
  await photo.scrollIntoViewIfNeeded();
  await expect.poll(() => work(page, 5000)).toBe(1);
  const initial = await photo.getAttribute("aria-label");
  await expect(photo).not.toHaveAttribute("aria-label", initial!, { timeout: 7000 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(() => work(page, 5000)).toBe(0);
});

test("fabric-duct desktop step animation stays idle in the mobile layout", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/fabric-duct");
  await page.locator("#one-stop-heading").scrollIntoViewIfNeeded();
  await expect.poll(() => work(page, 1800)).toBe(0);
  await page.setViewportSize({ width: 1440, height: 900 });
  const steps = page.locator('section[aria-labelledby="one-stop-heading"] > ol');
  await steps.scrollIntoViewIfNeeded();
  await expect.poll(() => work(page, 1800)).toBe(1);
  const first = steps.locator("[data-active=true]");
  const initial = await first.textContent();
  await expect(first).not.toHaveText(initial!, { timeout: 4000 });
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await expect.poll(() => work(page, 1800)).toBe(0);
});
