import { existsSync } from "node:fs";
import { test, expect } from "./helpers/safe-test";

for (const path of ["/", "/solutions", "/fabric-duct", "/contact"]) {
  for (const width of [390, 1440]) {
    test(`${path} ${width}: review candidate @visual`, async ({ page }, info) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(path);
      await page.evaluate(() => document.fonts.ready);
      await page.locator("img").evaluateAll(async (elements) => {
        await Promise.all(
          elements.map(async (element) => {
            const image = element as HTMLImageElement;
            image.loading = "eager";
            try {
              await image.decode();
            } catch {
              /* Resource audit reports failures separately. */
            }
          }),
        );
      });
      const name = `${path.replaceAll("/", "-") || "home"}-${width}.png`;
      if (existsSync(info.snapshotPath(name))) {
        await expect(page).toHaveScreenshot(name, { fullPage: true, animations: "disabled" });
      } else {
        const body = await page.screenshot({
          path: info.outputPath(`candidate-${name}`),
          fullPage: true,
          animations: "disabled",
        });
        await info.attach("UNAPPROVED visual candidate", { body, contentType: "image/png" });
        info.annotations.push({
          type: "manual",
          description:
            "No approved baseline exists. Candidate capture only; not a visual regression pass.",
        });
      }
    });
  }
}
