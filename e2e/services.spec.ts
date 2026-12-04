import { test, expect } from "./helpers/safe-test";

for (const route of [
  "/about",
  "/solutions",
  "/solutions/cooling-tower",
  "/solutions/precision-ac",
  "/solutions/cold-storage",
  "/fabric-duct",
]) {
  test(`${route}: section destinations, active section and FAQ`, async ({ page }) => {
    await page.goto(route);
    const menu = page
      .locator("main nav")
      .filter({ has: page.locator('a[href^="#"]') })
      .first();
    const links = menu.locator('a[href^="#"]');
    await expect(links.first()).toBeVisible();
    const ids = await links.evaluateAll((es) => es.map((e) => e.getAttribute("href")!.slice(1)));
    expect(ids.length).toBeGreaterThan(2);
    for (const id of ids) await expect(page.locator(`[id="${id}"]`)).toHaveCount(1);
    const last = links.last();
    const hash = await last.getAttribute("href");
    await last.click();
    await expect(page).toHaveURL(new RegExp(hash! + "$"));
    await expect(page.locator(hash!)).toBeInViewport();
    if (route !== "/about") {
      const details = page.locator("main details");
      expect(await details.count()).toBeGreaterThan(1);
      await details.nth(1).locator("summary").click();
      await expect(details.nth(1)).toHaveAttribute("open", "");
      await details.nth(1).locator("summary").click();
      await expect(details.nth(1)).not.toHaveAttribute("open", "");
    }
    if (route === "/about") {
      await expect(page.locator('main a[href="/solutions/cold-storage"]').first()).toHaveCount(1);
      await expect(page.locator('header a[href="/contact"]').first()).toHaveCount(1);
    } else {
      await expect(page.locator('main a[href="/contact"]').first()).toHaveCount(1);
    }
  });
}

test("mobile work-process card selection scrolls the actual track", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/solutions/cold-storage");
  const steps = page.getByRole("navigation", { name: "작업 단계" });
  await steps.getByRole("button").nth(2).click();
  await expect(steps.getByRole("button").nth(2)).toHaveAttribute("aria-current", "step");
  const track = page.getByRole("list", { name: "단계별 작업 사진" });
  expect(await track.evaluate((e) => e.scrollLeft)).toBeGreaterThan(0);
});
