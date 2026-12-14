import type { Page, Locator } from "@playwright/test";
export async function openForm(page: Page, variant: "desktop" | "mobile" | "detailed") {
  await page.setViewportSize({ width: variant === "mobile" ? 390 : 1440, height: 900 });
  await page.goto(variant === "detailed" ? "/contact" : "/");
  const form = page
    .locator("form:visible")
    .filter({ has: page.locator('[name="manager"]') })
    .first();
  await form.locator('[name="manager"]').fill("E2E 담당자");
  await form.locator('[name="phone"]').fill("01000000000");
  await form.locator('[name="message"]').fill("자동화 테스트용 모의 문의입니다.");
  const category = form.locator('select[name="category"]');
  if (await category.count()) await category.selectOption({ label: "냉동공조" });
  const email = form.locator('[name="email"]');
  if (await email.isVisible()) await email.fill("e2e@example.test");
  await form.locator('[name="privacy"]').check();
  return form;
}
export function submitButton(form: Locator) {
  return form.locator('button:not([type="button"])').last();
}
