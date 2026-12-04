import { test, expect, publicPages } from "./helpers/safe-test";

const widths = [
  320, 360, 375, 390, 412, 430, 639, 640, 767, 768, 820, 959, 960, 1023, 1024, 1199, 1200, 1279,
  1280, 1439, 1440, 1599, 1600, 1919, 1920, 2560,
];
for (const path of publicPages) {
  test(`${path}: responsive overflow and Korean word wrapping @responsive`, async ({
    page,
  }, info) => {
    await page.goto(path);
    await page.evaluate(() => document.fonts.ready);
    const results = [];
    for (const width of widths) {
      await page.setViewportSize({ width, height: 900 });
      await page.evaluate(
        () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
      );
      const result = await page.evaluate(() => {
        const splits: string[] = [];
        const main = document.querySelector("main")!;
        const walker = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
        while (walker.nextNode()) {
          const node = walker.currentNode,
            parent = node.parentElement;
          if (
            !parent ||
            !parent.getClientRects().length ||
            parent.closest('script,style,[aria-hidden="true"]')
          )
            continue;
          const rect = parent.getBoundingClientRect();
          if (rect.right < 0 || rect.left > innerWidth) continue;
          for (const match of node.textContent!.matchAll(/[가-힣]{2,}/g)) {
            const range = document.createRange();
            range.setStart(node, match.index!);
            range.setEnd(node, match.index! + match[0].length);
            if (
              new Set(
                Array.from(range.getClientRects())
                  .filter((r) => r.width > 0)
                  .map((r) => Math.round(r.top)),
              ).size > 1
            )
              splits.push(match[0]);
          }
        }
        return { overflow: document.documentElement.scrollWidth > innerWidth + 1, splits };
      });
      results.push({ width, ...result });
    }
    await info.attach("responsive-measurements", {
      body: JSON.stringify(results, null, 2),
      contentType: "application/json",
    });
    expect(
      results.filter((r) => r.overflow),
      "page-wide overflow; intentional scroll tracks excluded",
    ).toEqual([]);
    expect(
      results.filter((r) => r.width < 1024 && r.splits.length),
      "mobile Korean words crossing lines",
    ).toEqual([]);
  });
}

test("landscape and equivalent 200% desktop layout @responsive", async ({ page }, info) => {
  for (const viewport of [
    { width: 844, height: 390 },
    { width: 720, height: 450 },
  ]) {
    await page.setViewportSize(viewport);
    await page.goto("/contact");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(
      true,
    );
    await page.screenshot({
      path: info.outputPath(`${viewport.width}x${viewport.height}.png`),
      fullPage: true,
    });
  }
  info.annotations.push({
    type: "manual",
    description:
      "720x450 emulates CSS layout space of a 1440x900 viewport at 200%; native browser zoom and OS font scaling require manual testing.",
  });
});
