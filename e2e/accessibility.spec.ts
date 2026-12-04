import AxeBuilder from "@axe-core/playwright";
import { test, expect, publicPages } from "./helpers/safe-test";

for (const path of publicPages) {
  test(`${path}: WCAG 2.2 AA automated audit @a11y`, async ({ page }, info) => {
    const findings = [];
    for (const width of [390, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(path);
      await page.evaluate(() => document.fonts.ready);
      const result = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
        .analyze();
      findings.push({ width, violations: result.violations, incomplete: result.incomplete });
    }
    await info.attach("axe-results", {
      body: JSON.stringify(findings, null, 2),
      contentType: "application/json",
    });
    expect(
      findings.flatMap((f) =>
        f.violations.map((v) => ({
          width: f.width,
          id: v.id,
          impact: v.impact,
          nodes: v.nodes.map((n) => n.target),
        })),
      ),
      "axe violations; visual and screen-reader review remains separate",
    ).toEqual([]);
  });
}
