import { test, expect, publicPages } from "./helpers/safe-test";

test("unique titles, metadata, canonical, JSON-LD and sitemap destinations @seo", async ({
  page,
  context,
  baseURL,
}, info) => {
  test.setTimeout(180000);
  const titles = [],
    inventory = [];
  for (const path of publicPages) {
    await page.goto(path);
    const title = await page.title();
    titles.push(title);
    expect(title.length).toBeGreaterThan(5);
    await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", /\S/);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      `https://www.sanjungeng.co.kr${path === "/" ? "" : path}`,
    );
    for (const raw of await page.locator('script[type="application/ld+json"]').allTextContents())
      expect(() => JSON.parse(raw)).not.toThrow();
    inventory.push({
      path,
      title,
      og: await page
        .locator('meta[property="og:title"]')
        .getAttribute("content")
        .catch(() => null),
    });
  }
  expect(new Set(titles).size).toBe(titles.length);
  const robots = await context.request.get("/robots.txt");
  expect(robots.status()).toBe(200);
  expect(await robots.text()).toContain("Disallow: /api/");
  const sitemap = await context.request.get("/sitemap.xml");
  expect(sitemap.status()).toBe(200);
  const xml = await sitemap.text();
  const destinations = [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
  expect(destinations.length).toBeGreaterThanOrEqual(10);
  expect(destinations.some((path) => path.startsWith("/admin"))).toBe(false);
  const statuses = [];
  for (const path of new Set(destinations)) {
    const r = await context.request.get(new URL(path, baseURL).toString());
    statuses.push({ path, status: r.status() });
  }
  await info.attach("seo-inventory", {
    body: JSON.stringify({ inventory, statuses }, null, 2),
    contentType: "application/json",
  });
  expect(statuses.filter((r) => r.status !== 200)).toEqual([]);
});

test("legacy redirects retain correct destinations @seo", async ({ context }) => {
  for (const [from, to] of [
    ["/company/about.asp", "/about"],
    ["/company/maintenance.asp", "/solutions"],
    ["/company/textile.asp", "/fabric-duct"],
    ["/customer/data.asp", "/fabric-duct/resources"],
    ["/customer/estimate.asp", "/contact"],
  ]) {
    const r = await context.request.get(from, { maxRedirects: 0 });
    expect([301, 302, 307, 308]).toContain(r.status());
    expect(r.headers().location).toBe(to);
  }
});
