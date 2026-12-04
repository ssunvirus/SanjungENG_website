# Live image audit

Run from the `web` directory after a deployment:

```powershell
npm run images:audit:live
```

To check another deployment and choose the report path:

```powershell
npm run images:audit:live -- https://www.sanjungeng.co.kr .tmp/live-images.json
```

This read-only audit reads the sitemap and checks the initial HTML's image `src`, every `srcset` size, inline CSS URLs, and original sources behind Next.js optimization requests. It also checks the shared API image inventory, including pictures hidden behind tabs or carousels. It makes six concurrent requests and does not execute analytics scripts or submit forms.

The JSON report lists failing URLs, HTTP status, response type, and referring pages. `broken` contains actual resource failures. `optimizationDiagnostics` separately records synthetic optimization probes: these may fail even after a page correctly bypasses optimization. Only actual resource or page failures cause exit code 1.

Coverage is limited to sitemap pages and the shared API inventory. External CSS images, JavaScript-only images outside that inventory, private pages, and visual decoding/layout defects need browser checks. A successful HTTP response alone does not prove visual correctness. The audit requests every discovered size, so a full production run can make many image optimization requests; run after releases or image-related changes rather than continuously.
