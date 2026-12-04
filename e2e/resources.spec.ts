import { test, expect, publicPages } from "./helpers/safe-test";

test("internal/external link inventory and local PDF resources", async ({
  page,
  context,
}, info) => {
  test.setTimeout(180000);
  const internal = new Set<string>(),
    external = new Set<string>(),
    pdf = new Set<string>();
  const brokenHashes = [];
  for (const path of publicPages) {
    await page.goto(path);
    const links = await page
      .locator("a[href]")
      .evaluateAll((es) => es.map((e) => e.getAttribute("href")!));
    for (const href of links) {
      if (
        href.startsWith("#") &&
        href.length > 1 &&
        !(await page.locator(`[id="${href.slice(1)}"]`).count())
      )
        brokenHashes.push({ path, href });
      if (href.startsWith("/") && !href.startsWith("//")) {
        if (/\.pdf(?:\?|$)/i.test(href)) pdf.add(href);
        else if (!href.startsWith("/api/")) internal.add(href.split("#")[0]);
      } else if (/^https?:/.test(href)) {
        const url = new URL(href);
        expect(["https:", "http:"]).toContain(url.protocol);
        external.add(href);
      }
    }
  }
  const responses = [];
  for (const path of internal) {
    const response = await context.request.get(path);
    responses.push({ path, status: response.status() });
  }
  for (const path of pdf) {
    const response = await context.request.get(path, { headers: { Range: "bytes=0-1023" } });
    expect([200, 206]).toContain(response.status());
    expect((await response.body()).subarray(0, 4).toString()).toBe("%PDF");
  }
  await info.attach("link-inventory", {
    body: JSON.stringify(
      { responses, external: [...external], pdf: [...pdf], brokenHashes },
      null,
      2,
    ),
    contentType: "application/json",
  });
  expect(brokenHashes).toEqual([]);
  expect(responses.filter((r) => r.status >= 400)).toEqual([]);
  info.annotations.push({
    type: "manual",
    description:
      "External URLs validated syntactically only. Third-party blog/PDF availability not inferred from blocked analytics or cross-origin requests.",
  });
});

for (const path of [
  "/",
  "/solutions/cooling-tower",
  "/fabric-duct",
  "/projects",
  "/projects/wonsam-nonghyup",
]) {
  test(`${path}: actual lazy images and resource failures @resources`, async ({
    page,
    audit,
  }, info) => {
    test.setTimeout(90000);
    const failures: { url: string; status: number }[] = [];
    page.on("response", (response) => {
      if (response.status() >= 400 && !response.url().includes("project-videos"))
        failures.push({ url: response.url().split("?")[0], status: response.status() });
    });
    await page.goto(path);
    const images = await page.locator("main img").evaluateAll(async (es) =>
      Promise.all(
        es.map(async (element) => {
          const e = element as HTMLImageElement;
          e.loading = "eager";
          try {
            await e.decode();
          } catch {
            /* Record the broken resource rather than hiding it. */
          }
          return {
            src: e.getAttribute("src"),
            loaded: e.complete && e.naturalWidth > 0,
            width: e.naturalWidth,
            height: e.naturalHeight,
            sizes: e.sizes,
            currentSrc: e.currentSrc,
          };
        }),
      ),
    );
    await info.attach("image-inventory", {
      body: JSON.stringify({ images, failures }, null, 2),
      contentType: "application/json",
    });
    expect(images.filter((e) => !e.loaded)).toEqual([]);
    expect(failures).toEqual([]);
    expect(audit.errors).toEqual([]);
  });
}
