import { test, expect } from "./helpers/safe-test";

test("@responsive shared inquiry keeps one form and its values across the desktop breakpoint", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/fabric-duct");
  const form = page.locator("#fabric-inquiry form");
  await expect(form).toHaveCount(1);
  await expect(form.getByRole("textbox", { name: "담당자명", exact: true })).toHaveCount(1);
  for (const name of ["company", "manager", "phone", "category", "message", "privacy"]) {
    await expect(form.locator(`[name="${name}"]`)).toHaveCount(1);
  }
  await form.locator('[name="manager"]').fill("화면 전환 확인");
  await form.locator('[name="category"]').selectOption("패브릭덕트");
  const email = form.locator('[name="email"]');
  await email.fill("invalid-email");
  await page.setViewportSize({ width: 390, height: 900 });
  await expect(form).toHaveCount(1);
  await expect(email).toBeHidden();
  await expect(email).toBeDisabled();
  await expect(form.getByRole("textbox", { name: "이름", exact: false })).toHaveCount(1);
  await expect(form.locator('[name="manager"]')).toHaveValue("화면 전환 확인");
  await expect(form.locator('[name="category"]')).toHaveValue("패브릭덕트");
  await page.setViewportSize({ width: 1024, height: 900 });
  await expect(email).toBeVisible();
  await expect(email).toBeEnabled();
  await expect(email).toHaveValue("invalid-email");
});

test("@responsive one-stop uses three cards for both the mobile carousel and desktop", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await page.goto("/fabric-duct");
  const section = page.locator("#fabric-one-stop");
  const cards = section.locator('ol[aria-label="단계별 작업 사진"] > li');
  await expect(cards).toHaveCount(3);
  const navigation = section.getByRole("navigation", { name: "작업 단계" });
  await navigation.getByRole("button", { name: "3 세척 관리" }).click();
  await expect(navigation.getByRole("button", { name: "3 세척 관리" })).toHaveAttribute(
    "aria-current",
    "step",
  );
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(cards).toHaveCount(3);
  await expect(navigation).toBeHidden();
  await expect(cards.nth(2)).toBeVisible();
});
