import { test, expect } from "./helpers/safe-test";

test("unauthenticated admin is redirected and no analytics scripts are rendered", async ({
  page,
}) => {
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/admin\/login/);
  await expect(page.getByRole("heading", { name: "관리자 로그인" })).toBeVisible();
  await expect(
    page.locator('script[src*="googletagmanager"],script[src*="wcs.naver"]'),
  ).toHaveCount(0);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  await expect(page.locator('a[href="/api/auth/signin/cognito"]')).toBeVisible();
});

test("invalid session message and unauthenticated read-only API", async ({ page, context }) => {
  await page.goto("/admin/login?error=expired");
  await expect(page.locator("main").getByRole("alert")).toContainText("로그인이 만료되었거나");
  const response = await context.request.get("/api/admin/projects");
  expect(response.status()).toBe(401);
  expect(response.headers()["cache-control"]).toContain("no-store");
});
