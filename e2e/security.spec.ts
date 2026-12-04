import { test, expect } from "./helpers/safe-test";

test("HTML and SVG security headers", async ({ context }) => {
  for (const path of ["/", "/logo-default.svg", "/api/admin/projects"]) {
    const response = await context.request.get(path);
    const headers = response.headers();
    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(headers["x-frame-options"]).toBe("SAMEORIGIN");
    expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
    expect(headers["x-powered-by"]).toBeUndefined();
  }
});
