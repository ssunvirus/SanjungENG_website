import { readFile, writeFile } from "node:fs/promises";

// Read-only HTTP audit. Never submits forms or fires conversion events.
// Usage: node scripts/audit-seo-migration.mjs https://www.sanjungeng.co.kr report.json
const base = new URL(process.argv[2] || "https://www.sanjungeng.co.kr");
const canonicalOrigin = "https://www.sanjungeng.co.kr";
const config = await readFile(new URL("../next.config.ts", import.meta.url), "utf8");
const redirects = [...config.matchAll(/source: "([^"]+\.asp)", destination: "([^"]+)"/g)];
const results = [];
async function check(path, inspect, userAgent) {
  try {
    const response = await fetch(new URL(path, base), {
      redirect: "manual",
      signal: AbortSignal.timeout(30000),
      headers: userAgent ? { "User-Agent": userAgent } : {},
    });
    const body = await response.text();
    const failures = inspect(response, body);
    results.push({
      path,
      userAgent,
      status: response.status,
      location: response.headers.get("location"),
      failures,
    });
    return body;
  } catch (error) {
    results.push({ path, userAgent, failures: [error.message] });
    return "";
  }
}
const statusFailure = (response, expected) =>
  response.status === expected ? [] : [`Expected ${expected}, received ${response.status}`];
for (const [, source, destination] of redirects) {
  for (const suffix of ["", "?gclid=seo-audit&NaPm=seo-audit&utm_source=seo-audit"]) {
    await check(source + suffix, (response) => {
      const failures = [301, 308].includes(response.status) ? [] : ["Expected permanent redirect"];
      const location = new URL(response.headers.get("location") || source, base);
      if (location.pathname !== destination) failures.push(`Expected destination ${destination}`);
      for (const [key, value] of new URLSearchParams(suffix.slice(1))) {
        if (location.searchParams.get(key) !== value)
          failures.push(`Lost attribution parameter ${key}`);
      }
      return failures;
    });
  }
}
for (const path of [
  "/customer/notice.asp",
  "/member/useinfo.asp",
  "/unknown-retired.asp",
  "/company/unknown-retired.asp",
  "/seo-audit-nonexistent-20261130",
  "/projects/seo-audit-nonexistent-20261130",
]) {
  for (const agent of [undefined, "Googlebot"]) {
    await check(
      path,
      (response) => ([404, 410].includes(response.status) ? [] : ["Expected 404 or 410"]),
      agent,
    );
  }
}
const robots = await check("/robots.txt", (response, body) => [
  ...statusFailure(response, 200),
  ...(!body.includes(`Sitemap: ${canonicalOrigin}/sitemap.xml`)
    ? ["Missing canonical sitemap"]
    : []),
  ...(/^Disallow:\s*(?:\/\s*$|.*\.asp)/im.test(body) ? ["Public/ASP crawling blocked"] : []),
]);
const sitemap = await check("/sitemap.xml", (response) => statusFailure(response, 200));
const urls = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map((match) => match[1]);
if (!urls.length) results.push({ path: "/sitemap.xml", failures: ["Empty sitemap"] });
for (let index = 0; index < urls.length; index += 4) {
  await Promise.all(
    urls.slice(index, index + 4).map(async (url) => {
      const parsed = new URL(url);
      await check(parsed.pathname + parsed.search, (response, body) => {
        const failures = statusFailure(response, 200);
        if (
          parsed.origin !== canonicalOrigin ||
          parsed.search ||
          /\.asp$|^\/(api|admin)(\/|$)/i.test(parsed.pathname)
        )
          failures.push("Invalid sitemap URL");
        const canonical = body.match(/<link[^>]+rel="canonical"[^>]*href="([^"]+)"/)?.[1];
        if (!canonical || new URL(canonical).href !== parsed.href)
          failures.push("Canonical mismatch");
        if (/<meta[^>]+name="robots"[^>]+content="[^"]*noindex/i.test(body))
          failures.push("Sitemap page is noindex");
        if (/(?:href|action)="[^"\s]*\.asp(?:[?"#])/i.test(body))
          failures.push("Legacy ASP link in rendered HTML");
        return failures;
      });
    }),
  );
}
const report = {
  checkedAt: new Date().toISOString(),
  base: base.href,
  sitemapUrlCount: urls.length,
  failed: results.filter((result) => result.failures.length).length,
  robots,
  results,
};
if (process.argv[3]) await writeFile(process.argv[3], JSON.stringify(report, null, 2) + "\n");
console.log(
  JSON.stringify(
    {
      base: report.base,
      checks: results.length,
      sitemapUrlCount: urls.length,
      failed: report.failed,
      failures: results.filter((result) => result.failures.length),
    },
    null,
    2,
  ),
);
process.exitCode = report.failed ? 1 : 0;
