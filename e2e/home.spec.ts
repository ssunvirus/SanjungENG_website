import { test, expect } from "./helpers/safe-test";

test("single Hero/customers, indicators, resize and manual controls", async ({
  page,
  isMobile,
}) => {
  await page.goto("/");
  const hero = page.getByRole("region", { name: "산정엔지니어링 주요 서비스" });
  await expect(hero).toHaveCount(1);
  await expect(page.getByRole("region", { name: "함께한 주요 현장" })).toHaveCount(1);
  const button = isMobile
    ? hero.getByRole("button", { name: "패브릭덕트 솔루션 보기", exact: true })
    : hero.getByRole("button", { name: "2번 슬라이드 보기" });
  await button.click();
  if (isMobile) await expect(button).toHaveAttribute("aria-pressed", "true");
  else await expect(button).toHaveAttribute("aria-current", "true");
  await page.setViewportSize({ width: 820, height: 900 });
  await expect(
    hero.getByRole("button", { name: "패브릭덕트 솔루션 보기", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(hero.getByRole("button", { name: "2번 슬라이드 보기" })).toHaveAttribute(
    "aria-current",
    "true",
  );
  await hero.getByRole("button", { name: "다음 슬라이드" }).click();
  await expect(hero.getByRole("button", { name: "1번 슬라이드 보기" })).toHaveAttribute(
    "aria-current",
    "true",
  );
  await hero.getByRole("button", { name: "이전 슬라이드" }).click();
  await expect(hero.getByRole("button", { name: "2번 슬라이드 보기" })).toHaveAttribute(
    "aria-current",
    "true",
  );
});

test("Hero autoplay pause/resume and reduced motion", async ({ page, browserName }) => {
  const realTimers = browserName === "webkit";
  const advance = async (ms: number) => {
    // WebKit clock emulation missed a real running timer; measure actual elapsed intervals instead.
    if (realTimers) await page.waitForTimeout(ms);
    else await page.clock.fastForward(ms);
  };
  const flush = async () => {
    if (realTimers)
      await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(resolve)));
    else await page.clock.runFor(50);
  };
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  if (!realTimers) await page.clock.install();
  await page.goto("/");
  const first = page.getByRole("button", { name: "1번 슬라이드 보기" });
  await expect(first).toHaveAttribute("aria-current", "true");
  await flush();
  await advance(6500);
  await expect(page.getByRole("button", { name: "2번 슬라이드 보기" })).toHaveAttribute(
    "aria-current",
    "true",
  );
  await page.getByRole("button", { name: "슬라이드 일시 정지" }).click();
  await advance(7000);
  await expect(page.getByRole("button", { name: "2번 슬라이드 보기" })).toHaveAttribute(
    "aria-current",
    "true",
  );
  await page.getByRole("button", { name: "슬라이드 자동 재생" }).click();
  await advance(6500);
  await expect(first).toHaveAttribute("aria-current", "true");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.reload();
  await expect(first).toHaveAttribute("aria-current", "true");
  await flush();
  await advance(6500);
  await expect(first).toHaveAttribute("aria-current", "true");
  await page.evaluate(() => {
    const state = window as unknown as { __motionChanged: boolean };
    state.__motionChanged = false;
    matchMedia("(prefers-reduced-motion: reduce)").addEventListener(
      "change",
      () => {
        state.__motionChanged = true;
      },
      { once: true },
    );
  });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect
    .poll(() =>
      page.evaluate(() => (window as unknown as { __motionChanged: boolean }).__motionChanged),
    )
    .toBe(true);
  await advance(6500);
  await expect(page.getByRole("button", { name: "2번 슬라이드 보기" })).toHaveAttribute(
    "aria-current",
    "true",
  );
});

test("mobile touch gesture changes slide", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const hero = page.getByRole("region", { name: "산정엔지니어링 주요 서비스" });
  await hero.evaluate((element) => {
    // Desktop Firefox has no native Touch constructor; exercise the same DOM event contract.
    const start = new Event("touchstart", { bubbles: true, cancelable: true });
    Object.assign(start, { touches: [{ identifier: 1, clientX: 300, clientY: 200 }] });
    element.dispatchEvent(start);
    const end = new Event("touchend", { bubbles: true, cancelable: true });
    Object.assign(end, { changedTouches: [{ identifier: 1, clientX: 100, clientY: 205 }] });
    element.dispatchEvent(end);
  });
  await expect(
    hero.getByRole("button", { name: "패브릭덕트 솔루션 보기", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
});
