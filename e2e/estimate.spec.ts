import { test, expect } from "./helpers/safe-test";
import { openForm, submitButton } from "./helpers/forms";

for (const variant of ["desktop", "mobile", "detailed"] as const) {
  test(`${variant}: delayed success, duplicate click prevention, reset and one conversion`, async ({
    page,
  }) => {
    let requests = 0;
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    await page.route("**/api/estimate", async (route) => {
      requests++;
      await gate;
      await route.fulfill({ json: { message: "mock accepted", received: true } });
    });
    const form = await openForm(page, variant);
    const submit = submitButton(form);
    await submit.click();
    await expect(submit).toBeDisabled();
    await expect.poll(() => requests).toBe(1);
    release();
    await expect(form).toContainText("문의가 접수되었습니다.");
    await expect(form.locator('[name="manager"]')).toHaveValue("");
    const events = await page.evaluate(() => ({
      naver: window.__naverEvents,
      google: Array.from(
        (window as unknown as { dataLayer: ArrayLike<ArrayLike<unknown>>[] }).dataLayer || [],
      ).map((item) => Array.from(item)),
    }));
    expect(events.naver.filter((e) => (e as { type: string }).type === "lead")).toHaveLength(1);
    expect(events.google.filter((e) => e[0] === "event" && e[1] === "generate_lead")).toHaveLength(
      1,
    );
    expect(events.google.filter((e) => e[0] === "event" && e[1] === "conversion")).toHaveLength(1);
    expect(requests).toBe(1);
  });

  test(`${variant}: native consent validation, failure preserves fields and does not convert`, async ({
    page,
  }) => {
    let requests = 0;
    await page.route("**/api/estimate", (route) => {
      requests++;
      return route.fulfill({ status: 503, json: { message: "모의 서버 오류" } });
    });
    const form = await openForm(page, variant);
    await expect(form.locator('a[href="/privacy"]')).toHaveCount(1);
    await form.locator('[name="privacy"]').uncheck();
    await submitButton(form).click();
    expect(requests).toBe(0);
    expect(
      await form
        .locator('[name="privacy"]')
        .evaluate((e: HTMLInputElement) => e.validity.valueMissing),
    ).toBe(true);
    await form.locator('[name="privacy"]').check();
    await submitButton(form).click();
    await expect(form).toContainText("모의 서버 오류");
    await expect(form.locator('[name="manager"]')).toHaveValue("E2E 담당자");
    expect(await page.evaluate(() => window.__naverEvents)).toEqual([]);
  });
}

test("detailed attachment selection, removal, invalid files and large-upload failure", async ({
  page,
}) => {
  const form = await openForm(page, "detailed");
  const input = form.locator('input[type="file"]');
  await input.setInputFiles({
    name: "test.exe",
    mimeType: "application/octet-stream",
    buffer: Buffer.from("test"),
  });
  await expect(form.getByRole("alert")).toContainText("JPG, PNG, WEBP, PDF 또는 ZIP");
  await input.setInputFiles([
    { name: "plan.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4") },
    { name: "photo.png", mimeType: "image/png", buffer: Buffer.from("PNG") },
  ]);
  await expect(form.getByRole("list", { name: "선택한 첨부파일" }).locator("li")).toHaveCount(2);
  await form.getByRole("button", { name: /plan.pdf.*삭제/ }).click();
  await expect(form.getByRole("list", { name: "선택한 첨부파일" }).locator("li")).toHaveCount(1);
  await input.setInputFiles({
    name: "large.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.alloc(4 * 1024 * 1024),
  });
  await page.route("**/api/estimate/attachments/upload", (route) =>
    route.fulfill({ status: 503, json: { message: "모의 업로드 오류" } }),
  );
  await submitButton(form).click();
  await expect(form.getByRole("alert")).toContainText("모의 업로드 오류");
  await expect(form.locator('[name="manager"]')).toHaveValue("E2E 담당자");
});

test("network abort preserves inquiry and malformed success never converts", async ({ page }) => {
  let malformed = false;
  await page.route("**/api/estimate", (route) =>
    malformed
      ? route.fulfill({ contentType: "text/plain", body: "not-json" })
      : route.abort("failed"),
  );
  const form = await openForm(page, "detailed");
  await submitButton(form).click();
  await expect(form.getByRole("alert")).toBeVisible();
  await expect(form.locator('[name="manager"]')).toHaveValue("E2E 담당자");
  malformed = true;
  await submitButton(form).click();
  await expect(form.getByRole("alert")).toContainText("전송에 실패했습니다.");
  expect(await page.evaluate(() => window.__naverEvents)).toEqual([]);
});

test("detailed local validation and field length limits", async ({ page }) => {
  let requests = 0;
  await page.route("**/api/estimate", (route) => {
    requests++;
    return route.fulfill({ status: 400, json: { message: "unexpected mock request" } });
  });
  const form = await openForm(page, "detailed");
  await form.locator('[name="phone"]').fill("abc");
  await submitButton(form).click();
  await expect(form.getByRole("alert")).toContainText("연락처를 확인해주세요.");
  expect(requests).toBe(0);
  await form.locator('[name="phone"]').fill("01000000000");
  await form.locator('[name="message"]').fill("   ");
  await submitButton(form).click();
  await expect(form.getByRole("alert")).toBeVisible();
  expect(requests).toBe(0);
  await expect(form.locator('[name="message"]')).toHaveAttribute("maxlength", "3000");
  await form.locator('[name="email"]').fill("invalid-email");
  expect(
    await form.locator('[name="email"]').evaluate((e: HTMLInputElement) => e.validity.typeMismatch),
  ).toBe(true);
});

test("large upload success is entirely simulated, including storage POST", async ({ page }) => {
  const form = await openForm(page, "detailed");
  let grants = 0,
    uploads = 0,
    submissions = 0;
  await page.route("**/api/estimate/attachments/upload", (route) => {
    grants++;
    return route.fulfill({
      json: {
        token: "e2e-mock-token",
        uploads: [
          { url: new URL("/__e2e/storage", page.url()).toString(), fields: { key: "mock-only" } },
        ],
      },
    });
  });
  await page.route("**/__e2e/storage", (route) => {
    uploads++;
    return route.fulfill({ status: 204 });
  });
  await page.route("**/api/estimate", (route) => {
    submissions++;
    expect(route.request().postDataJSON().uploadsToken).toBe("e2e-mock-token");
    return route.fulfill({ json: { received: true } });
  });
  await form.locator('input[type="file"]').setInputFiles({
    name: "mock-large.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.alloc(4 * 1024 * 1024),
  });
  await submitButton(form).click();
  await expect(form).toContainText("문의가 접수되었습니다.");
  expect({ grants, uploads, submissions }).toEqual({ grants: 1, uploads: 1, submissions: 1 });
});
