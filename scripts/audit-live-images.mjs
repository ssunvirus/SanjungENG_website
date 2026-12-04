import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";

// Read-only: fetch HTML and image resources without executing analytics or forms.
const base = new URL(process.argv[2] || "https://www.sanjungeng.co.kr");
const output = resolve(process.argv[3] || ".tmp/live-images.json");
const images = new Map();
const pages = [];
const failures = [];
const decode = (text) => text.replace(/&amp;/g, "&").replace(/&#38;/g, "&");
function add(raw, source, kind = "rendered") {
  if (!raw || /^(data:|blob:)/.test(raw)) return;
  const url = new URL(decode(raw), base);
  if (url.origin !== base.origin) return;
  const key = url.href;
  if (!images.has(key)) images.set(key, { url: key, kind, sources: new Set() });
  images.get(key).sources.add(source);
}
async function pool(items, action) {
  let index = 0;
  await Promise.all(
    Array.from({ length: 6 }, async () => {
      while (index < items.length) await action(items[index++]);
    }),
  );
}
async function fetchResource(url) {
  return fetch(url, { signal: AbortSignal.timeout(30000) });
}
async function sitemap(url, visited = new Set()) {
  if (visited.has(url)) return [];
  visited.add(url);
  const response = await fetchResource(url);
  if (!response.ok) throw new Error(`Sitemap HTTP ${response.status}: ${url}`);
  const xml = await response.text();
  const locations = [...xml.matchAll(/<loc>\s*([^<]+)\s*<\/loc>/g)].map((m) => {
    const parsed = new URL(decode(m[1]), base);
    return new URL(parsed.pathname + parsed.search, base).href;
  });
  if (!locations.length) throw new Error(`Empty sitemap: ${url}`);
  if (xml.includes("<sitemapindex")) {
    const children = [];
    for (const location of locations) children.push(...(await sitemap(location, visited)));
    return children;
  }
  return locations;
}

try {
  const urls = [...new Set(await sitemap(new URL("/sitemap.xml", base).href))];
  console.log(`Checking ${urls.length} sitemap pages...`);
  await pool(urls, async (url) => {
    try {
      const response = await fetchResource(url);
      const html = await response.text();
      pages.push({ url, status: response.status });
      if (!response.ok) failures.push({ kind: "page", url, status: response.status });
      for (const tag of html.matchAll(/<(?:img|source)\b[^>]*>/gi)) {
        // Video/audio <source> elements are not image resources.
        if (/^<source\b/i.test(tag[0]) && /\btype=["'](?:video|audio)\//i.test(tag[0])) continue;
        const src = tag[0].match(/\bsrc=["']([^"']+)["']/i);
        if (src) add(src[1], url);
        const srcset = tag[0].match(/\bsrcset=["']([^"']+)["']/i);
        if (srcset)
          for (const candidate of srcset[1].split(/,\s*/))
            add(candidate.trim().split(/\s+/)[0], url);
      }
      // Include inline CSS backgrounds; external CSS and JS-only states are not crawled.
      for (const match of html.matchAll(/url\(["']?([^\s)"']+)["']?\)/g)) add(match[1], url);
    } catch (error) {
      failures.push({ kind: "page", url, error: error.message });
    }
  });
} catch (error) {
  failures.push({ kind: "sitemap", error: error.message });
}

// Include API images behind tabs/carousels even when absent from initial HTML.
const shared = JSON.parse(
  await readFile(new URL("../config/site-project-images.json", import.meta.url)),
);
for (const key of shared) {
  add(`/api/site-images/${key}`, "config/site-project-images.json", "inventory-original");
  add(
    `/_next/image?${new URLSearchParams({ url: `/api/site-images/${key}`, w: "640", q: "75" })}`,
    "config/site-project-images.json (optimization diagnostic)",
    "optimization-probe",
  );
}
// Link failing optimizer requests back to their original URL for diagnosis.
for (const item of [...images.values()]) {
  const url = new URL(item.url);
  if (url.pathname === "/_next/image" && url.searchParams.has("url")) {
    for (const source of item.sources) add(url.searchParams.get("url"), source, "original");
  }
}

const results = [];
let checked = 0;
console.log(`Checking ${images.size} unique image URLs with 6 concurrent requests...`);
await pool([...images.values()], async (item) => {
  const result = { ...item, sources: [...item.sources] };
  try {
    const response = await fetchResource(item.url);
    result.status = response.status;
    result.contentType = response.headers.get("content-type") || "";
    const bytes = new Uint8Array(await response.arrayBuffer());
    result.bytes = bytes.length;
    result.ok = response.ok && result.contentType.startsWith("image/") && bytes.length > 0;
    if (!result.ok && !result.contentType.startsWith("image/")) {
      result.message = new TextDecoder().decode(bytes.slice(0, 240));
    }
  } catch (error) {
    result.ok = false;
    result.error = error.message;
  }
  results.push(result);
  if (++checked % 100 === 0) console.log(`Checked ${checked}/${images.size}`);
});
const broken = results.filter((item) => !item.ok && item.kind !== "optimization-probe");
const probes = results.filter((item) => !item.ok && item.kind === "optimization-probe");
const report = {
  base: base.href,
  checkedAt: new Date().toISOString(),
  coverage:
    "Sitemap HTML img/srcset, inline CSS, shared API inventory. Does not execute JS, inspect external CSS, or visually decode images.",
  summary: {
    pages: pages.length,
    images: results.length,
    broken: broken.length,
    diagnosticFailures: probes.length,
    pageFailures: failures.length,
  },
  failures,
  broken,
  optimizationDiagnostics: probes,
  pages: pages.sort((a, b) => a.url.localeCompare(b.url)),
  images: results.sort((a, b) => a.url.localeCompare(b.url)),
};
await mkdir(dirname(output), { recursive: true });
await writeFile(output, JSON.stringify(report, null, 2) + "\n");
console.log(JSON.stringify(report.summary));
console.log(`Report: ${output}`);
// Unsupported diagnostic probes alone should not fail a correctly bypassed site.
if (broken.length || failures.length) process.exitCode = 1;
