import { test, expect } from "./helpers/safe-test";

test("header submenus, keyboard navigation and history", async ({ page, isMobile }) => {
  await page.goto("/");
  if (isMobile) {
    await page.getByRole("button", { name: "메뉴 열기", exact: true }).click();
    const nav = page.getByRole("navigation", { name: "모바일 주요 메뉴" });
    await nav.getByRole("button", { name: "냉동공조", exact: true }).click();
    await nav.getByRole("link", { name: "냉각탑", exact: true }).click();
    await expect(page).toHaveURL(/\/solutions\/cooling-tower$/);
    await expect(page.locator("#mobile-navigation")).toHaveCount(0);
    await page.getByRole("button", { name: "메뉴 열기", exact: true }).click();
    await page.locator("#mobile-menu-toggle").focus();
    await page.keyboard.press("Escape");
    await expect(page.locator("#mobile-menu-toggle")).toHaveAttribute("aria-expanded", "false");
    await expect(page.locator("#mobile-menu-toggle")).toBeFocused();
  } else {
    const nav = page.getByRole("navigation", { name: "주요 메뉴", exact: true });
    await nav.getByRole("link", { name: "냉동공조", exact: true }).hover();
    const link = nav.getByRole("link", { name: "냉각탑", exact: true });
    await expect(link).toBeVisible();
    await link.focus();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/solutions\/cooling-tower$/);
  }
  await page.goBack();
  await expect(page).toHaveURL(/\/$/);
  await page.goForward();
  await expect(page).toHaveURL(/cooling-tower$/);
  await page.reload();
  await expect(page.getByRole("main")).toBeVisible();
});

test("fabric submenu and footer destinations", async ({ page, isMobile }) => {
  await page.goto("/");
  const nav = isMobile
    ? page.locator("#mobile-navigation")
    : page.getByRole("navigation", { name: "주요 메뉴", exact: true });
  if (isMobile) {
    await page.locator("#mobile-menu-toggle").click();
    await nav.getByRole("button", { name: "패브릭덕트", exact: true }).click();
  } else await nav.getByRole("link", { name: "패브릭덕트", exact: true }).hover();
  await nav.getByRole("link", { name: "인증서 & 카탈로그", exact: true }).click();
  await expect(page).toHaveURL(/\/fabric-duct\/resources$/);
  const footer = page.locator("footer");
  await expect(footer.locator('a[href="/privacy"]')).toHaveCount(1);
  await expect(footer.locator('a[href^="tel:"]').first()).toHaveAttribute(
    "href",
    /^tel:\+?[\d-]+$/,
  );
  await page.locator('a[href="/contact"]:visible').first().click();
  await expect(page).toHaveURL(/\/contact$/);
});

test("phone link invokes each tracking destination exactly once without dialling", async ({
  page,
  isMobile,
}) => {
  await page.goto("/");
  const hero = page.getByRole("region", { name: "산정엔지니어링 주요 서비스" });
  const indicator = hero.getByRole("button", {
    name: isMobile ? "패브릭덕트 솔루션 보기" : "2번 슬라이드 보기",
    exact: true,
  });
  await indicator.click();
  await expect(indicator).toHaveAttribute(isMobile ? "aria-pressed" : "aria-current", "true");
  await page.evaluate(() => {
    window.addEventListener("click", (event) => {
      if ((event.target as Element)?.closest('a[href^="tel:"]')) event.preventDefault();
    });
  });
  const phone = page.locator('footer a[href^="tel:"]').first();
  await phone.click();
  expect(await page.evaluate(() => window.__naverEvents)).toEqual([{ type: "custom001" }]);
  const google = await page.evaluate(() =>
    Array.from((window as unknown as { dataLayer: ArrayLike<unknown>[] }).dataLayer || []).map(
      (item) => Array.from(item),
    ),
  );
  expect(google.filter((event) => event[0] === "event" && event[1] === "phone_click")).toHaveLength(
    1,
  );
  expect(google.filter((event) => event[0] === "event" && event[1] === "conversion")).toHaveLength(
    1,
  );
});
