import { test, expect } from "./helpers/safe-test";
import { openForm, submitButton } from "./helpers/forms";

test("404 response and noindex", async ({ page }) => {
  const response = await page.goto("/e2e-does-not-exist");
  expect(response?.status()).toBe(404);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
});

test("mock rate-limit and server failures never convert or reset fields", async ({ page }) => {
  let status = 429;
  await page.route("**/api/estimate", (route) =>
    route.fulfill({ status, json: { message: `모의 오류 ${status}` } }),
  );
  const form = await openForm(page, "detailed");
  for (const code of [400, 401, 403, 429, 500, 503]) {
    status = code;
    await submitButton(form).click();
    await expect(form.getByRole("alert")).toContainText(`모의 오류 ${code}`);
    await expect(form.locator('[name="manager"]')).toHaveValue("E2E 담당자");
  }
  expect(await page.evaluate(() => window.__naverEvents)).toEqual([]);
});
