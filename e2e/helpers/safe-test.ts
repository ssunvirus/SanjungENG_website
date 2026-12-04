import { test as base, expect } from "@playwright/test";

type Audit = {
  errors: string[];
  blocked: string[];
  mutations: string[];
  resources: { url: string; bytes: number; cached: boolean }[];
};
declare global {
  interface Window {
    __naverEvents: unknown[];
  }
}
const media = new Map<string, { body: Buffer; contentType: string }>();
export const test = base.extend<{ audit: Audit }>({
  audit: [
    async ({ context, page, baseURL }, use) => {
      const audit: Audit = { errors: [], blocked: [], mutations: [], resources: [] };
      const origin = new URL(baseURL!).origin;
      await context.addInitScript(() => {
        window.__naverEvents = [];
        Object.assign(window, {
          wcs: {
            inflow() {},
            trans(value: unknown) {
              window.__naverEvents.push(value);
            },
          },
          wcs_do() {},
        });
      });
      await context.route("**/*", async (route) => {
        const request = route.request();
        const url = new URL(request.url());
        // WebKit can route in-memory image/video blob URLs; these are not network requests.
        if (!["http:", "https:"].includes(url.protocol)) return route.continue();
        if (url.origin !== origin) {
          audit.blocked.push(url.origin + url.pathname);
          return route.fulfill({ status: 200, contentType: "text/plain", body: "" });
        }
        if (!["GET", "HEAD", "OPTIONS"].includes(request.method())) {
          audit.mutations.push(request.method() + " " + url.pathname);
          return route.fulfill({
            status: 503,
            json: { message: "E2E safety: unmocked mutation blocked" },
          });
        }
        if (/^\/api\/auth\/(signin|callback|logout)/.test(url.pathname))
          return route.fulfill({
            status: 403,
            body: "Authentication side effects disabled in E2E",
          });
        if (url.pathname.startsWith("/api/project-videos/"))
          return route.fulfill({
            status: 503,
            body: "Video transfer disabled in broad regression",
          });
        if (["image", "font"].includes(request.resourceType())) {
          const cached = media.get(request.url());
          if (cached) {
            audit.resources.push({ url: request.url(), bytes: cached.body.length, cached: true });
            return route.fulfill({ status: 200, ...cached });
          }
          const response = await route.fetch();
          const body = await response.body();
          audit.resources.push({ url: request.url(), bytes: body.length, cached: false });
          if (response.ok() && body.length < 3 * 1024 * 1024 && media.size < 250)
            media.set(request.url(), {
              body,
              contentType: response.headers()["content-type"] || "application/octet-stream",
            });
          return route.fulfill({ response, body });
        }
        return route.continue();
      });
      const observe = (page: import("@playwright/test").Page) => {
        page.on("pageerror", (error) => audit.errors.push(error.message));
        page.on("console", (message) => {
          if (
            message.type() === "error" &&
            /hydration|hydrating|didn't match/i.test(message.text())
          )
            audit.errors.push(message.text());
        });
      };
      observe(page);
      context.on("page", observe);
      await use(audit);
      await context.unrouteAll({ behavior: "wait" });
      expect(audit.mutations, "Every mutation must have an explicit test mock").toEqual([]);
      await base.info().attach("network-safety-and-runtime", {
        body: JSON.stringify(audit, null, 2),
        contentType: "application/json",
      });
    },
    { auto: true },
  ],
});
export { expect };
export const publicPages = [
  "/",
  "/about",
  "/solutions",
  "/solutions/cooling-tower",
  "/solutions/precision-ac",
  "/solutions/cold-storage",
  "/fabric-duct",
  "/fabric-duct/resources",
  "/projects",
  "/contact",
  "/privacy",
  "/email-collection",
];
