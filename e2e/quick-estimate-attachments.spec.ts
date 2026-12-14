import { test, expect } from "./helpers/safe-test";
import { openForm, submitButton } from "./helpers/forms";

for (const variant of ["desktop", "mobile"] as const) {
  test(`${variant}: quick inquiry validates, removes and submits attachments`, async ({ page }) => {
    let accepted = false;
    let requests = 0;
    await page.route("**/api/estimate", (route) => {
      requests++;
      expect(route.request().headers()["content-type"]).toContain("multipart/form-data");
      expect(route.request().postDataBuffer()?.includes(Buffer.from('filename="plan.pdf"'))).toBe(
        true,
      );
      return route.fulfill({
        status: accepted ? 200 : 503,
        json: accepted ? { received: true } : { message: "mock attachment failure" },
      });
    });
    const form = await openForm(page, variant);
    const input = form.locator('input[type="file"]');
    await expect(input).toHaveCount(1);
    await input.setInputFiles({
      name: "test.exe",
      mimeType: "application/octet-stream",
      buffer: Buffer.from("test"),
    });
    await expect(form.getByRole("alert")).toContainText(/JPG.*PNG.*WEBP.*PDF.*ZIP/);
    await input.setInputFiles([
      { name: "plan.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4") },
      { name: "photo.png", mimeType: "image/png", buffer: Buffer.from("PNG") },
    ]);
    const files = form.getByRole("list");
    await expect(files.locator("li")).toHaveCount(2);
    await form.getByRole("button", { name: /photo.png/ }).click();
    await expect(files.locator("li")).toHaveCount(1);
    await submitButton(form).click();
    await expect(form.getByRole("alert")).toContainText("mock attachment failure");
    await expect(files).toContainText("plan.pdf");
    accepted = true;
    await submitButton(form).click();
    await expect(files).toHaveCount(0);
    await expect(form.locator('[name="manager"]')).toHaveValue("");
    expect(requests).toBe(2);
  });
}

test("quick inquiry uses the existing large-file upload", async ({ page }) => {
  const form = await openForm(page, "mobile");
  let grants = 0,
    uploads = 0,
    submissions = 0;
  await page.route("**/api/estimate/attachments/upload", (route) => {
    grants++;
    return route.fulfill({
      json: {
        token: "quick-upload-token",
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
    expect(route.request().postDataJSON().uploadsToken).toBe("quick-upload-token");
    return route.fulfill({ json: { received: true } });
  });
  await form.locator('input[type="file"]').setInputFiles({
    name: "large.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.alloc(4 * 1024 * 1024),
  });
  await submitButton(form).click();
  await expect(form.locator('[name="manager"]')).toHaveValue("");
  await expect(form.getByRole("list")).toHaveCount(0);
  expect({ grants, uploads, submissions }).toEqual({ grants: 1, uploads: 1, submissions: 1 });
});

test("quick inquiry accepts dropped files and enforces the attachment limit", async ({ page }) => {
  const form = await openForm(page, "desktop");
  const target = form.locator('input[type="file"]').locator("../..");
  const transfer = await page.evaluateHandle(() => {
    const data = new DataTransfer();
    for (let i = 0; i < 5; i++)
      data.items.add(new File(["%PDF-1.4"], `${i}.pdf`, { type: "application/pdf" }));
    return data;
  });
  await target.dispatchEvent("drop", { dataTransfer: transfer });
  const files = form.getByRole("list");
  await expect(files.locator("li")).toHaveCount(5);
  await form.locator('input[type="file"]').setInputFiles({
    name: "sixth.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("%PDF-1.4"),
  });
  await expect(form.getByRole("alert")).toContainText("5");
  await expect(files.locator("li")).toHaveCount(5);
});
