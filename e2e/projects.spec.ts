import { test, expect } from "./helpers/safe-test";

test("live read-only listing filters, detail photos, caption and list restoration", async ({
  page,
}) => {
  await page.goto("/projects");
  const category = page.getByRole("button", { name: "냉각탑", exact: true });
  await category.click();
  await expect(page).toHaveURL(/category=cooling-tower/);
  const card = page.locator('#projects-list a[href^="/projects/"]').first();
  await expect(card).toBeVisible();
  const href = await card.getAttribute("href");
  await card.click();
  await expect(page).toHaveURL(new RegExp(href!.split("?")[0]));
  await expect(page.locator("main article")).toBeVisible();
  await expect(page.locator("main article figure img").first()).toBeVisible();
  await expect(page.locator("main article figcaption").first()).not.toBeEmpty();
  await page.getByRole("link", { name: "목록으로 가기" }).click();
  await expect(page).toHaveURL(/category=cooling-tower/);
  await expect(page.locator(`#projects-list a[href="${href}"]`)).toBeVisible();
});

test("all filter categories, malformed queries and missing project", async ({ page }) => {
  await page.goto("/projects?page=-7&category=unknown");
  for (const category of ["냉동기", "저온저장고", "냉각탑", "항온항습기", "패브릭덕트", "전체"]) {
    await page.getByRole("button", { name: category, exact: true }).click();
    await expect(page.locator('#projects-list a[href^="/projects/"]').first()).toBeVisible();
  }
  const result = await page.goto("/projects/e2e-nonexistent-project");
  expect(result?.status()).toBe(404);
});

test("every sitemap project renders its saved detail structure, without downloading all galleries", async ({
  page,
  context,
}, info) => {
  test.setTimeout(180000);
  const xml = await (await context.request.get("/sitemap.xml")).text();
  const paths = [
    ...new Set(
      [...xml.matchAll(/<loc>(.*?)<\/loc>/g)]
        .map((m) => new URL(m[1]).pathname)
        .filter((p) => p.startsWith("/projects/")),
    ),
  ];
  expect(paths.length).toBeGreaterThan(0);
  const inventory = [];
  for (const path of paths) {
    const response = await page.goto(path);
    expect(response?.status(), path).toBe(200);
    const detail = page.locator("main > div article").first();
    await expect(page.getByRole("link", { name: "목록으로 가기" })).toHaveCount(1);
    inventory.push({
      path,
      title: await page.title(),
      photos: await detail.locator("figure img").count(),
      captions: await detail.locator("figcaption").allTextContents(),
      videos: await detail.locator("video").count(),
    });
  }
  await info.attach("live-project-detail-inventory", {
    body: JSON.stringify(inventory, null, 2),
    contentType: "application/json",
  });
});

test("historical project URL resolves to the same canonical case", async ({ page }) => {
  await page.goto("/projects/nonghyup-cold-storage");
  const title = await page.title();
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    "href",
    /\/projects\/wonsam-nonghyup$/,
  );
  await page.goto("/projects/wonsam-nonghyup");
  await expect(page).toHaveTitle(title);
});
