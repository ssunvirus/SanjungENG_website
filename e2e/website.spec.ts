import { test, expect, publicPages } from "./helpers/safe-test";

const pages = publicPages;

for (const path of pages) {
  test(`${path} 페이지 접속 검사 @smoke`, async ({ page, audit }) => {
    const response = await page.goto(path);

    expect(response?.status()).toBe(200);
    await expect(page.locator("main")).toBeVisible();
    await expect(page.locator("footer")).toBeVisible();
    expect(audit.errors).toEqual([]);
  });
}
