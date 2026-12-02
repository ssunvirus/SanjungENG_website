# ASP → Next.js SEO migration audit

## Scope and deployment state

Checked the public production site on 2026-11-30 KST and tested the changed production build locally. Changes are local; production deployment and Amplify console inspection remain pending. No AWS CLI/credential profile or connected browser was available. `amplify.yml` defines the build, not the console's custom rewrite/redirect rules.

The known ASP inventory comes from the existing Next.js redirect configuration. Search Console URL exports and the old ASP contents were not available, so this does not establish coverage of every historical URL or query-specific product-detail mapping.

## Responses and changes

The following existing permanent redirects return 308 in production and remain unchanged. All preserve `gclid`, `NaPm`, and `utm_source` in the HTTP Location response.

| Old path | Destination |
| --- | --- |
| /company/about.asp | /about |
| /company/maintenance.asp | /solutions |
| /company/prodInfoList.asp | /solutions |
| /company/textile.asp | /fabric-duct |
| /product/prodList.asp | /projects |
| /product/prodEmpRd.asp | /projects |
| /customer/data.asp | /fabric-duct/resources |
| /customer/estimate.asp | /contact |
| /member/person.asp | /privacy |
| /member/sitemap.asp | /sitemap.xml |

Removed the unrelated homepage redirects for `/customer/notice.asp` and `/member/useinfo.asp`. There are no corresponding notice/use-info pages in the current application. They now return the framework's normal 404 locally, including with a Googlebot User-Agent. A separate 410 route is unnecessary. Production still returns 308 to `/` until deployment.

Unknown ASP paths, an arbitrary nonexistent path, and a nonexistent project detail return 404 in production and locally. `/index.asp` and `/default.asp` also returned 404 in the initial production probe. No HTTP-200 soft 404 was observed for these paths. Homepage redirects for removed content were the identified soft-404 risk.

## Sitemap, canonical, links, tracking

- Production sitemap: 33 URLs, all returned 200 with matching canonical URLs; no ASP, admin, API, or query-string entries. No noindex pages found.
- Local sitemap: 30 URLs, all passed. The three additional production projects depend on the production database and are absent from the local environment.
- Source and rendered HTML of all production sitemap pages contained no legacy ASP links to remove.
- robots.txt allows public crawling, blocks `/api/`, and references the correct HTTPS www sitemap. ASP crawling remains allowed so Google can see redirects/404s.
- No changes to page components, metadata, robots, sitemap generation, image rewrites, analytics, conversion components, or estimate APIs. Existing public-layout conversion component tests pass. Parameter retention was verified via HTTP only; real paid-click conversion attribution was not tested.

## Amplify follow-up

The live response probes show working SSR routing for the tested paths, but cannot reveal the complete console rule list. In Amplify Hosting → Rewrites and redirects:

1. Export/back up the current rules before editing.
2. Inspect broad `/<*>` or SPA-regex rules with status `200` or `404-200` that rewrite missing pages to `/` or `/index.html`. Do not add such a fallback for this Next.js SSR app.
3. Check for separate console redirects overriding the two retired ASP paths; remove those overrides if present so Next.js can return 404.
4. Preserve canonical-domain rules, asset/proxy rules, and Amplify-generated SSR routing. Do not blanket-delete rules or replace the list with `[]` without inspection.
5. Deploy the tested Next.js change and rerun the audit against production. The two retired paths must return 404/410, with all other checks passing.

## Repeatable verification

```powershell
node scripts/audit-seo-migration.mjs https://www.sanjungeng.co.kr .tmp/seo-migration-production-after.json
```

The script only fetches documents; it does not run JavaScript, submit forms, or trigger phone conversions. It checks the configured ASP redirects, attribution parameters, missing URLs with ordinary/Googlebot User-Agents, robots, every sitemap URL, canonical, noindex, and rendered ASP links. Exit 1 indicates failed checks. The pre-deployment production audit correctly reports four failures: the two retired paths each tested with two User-Agents. Local audit passes 64/64 checks.

After deployment, inspect representative ASP URLs in Search Console and submit the current sitemap if needed. Occasional recrawling of old URLs can continue even after correct redirects/404s; disappearance from the crawl history is not the acceptance criterion.

## References

- Google: https://developers.google.com/search/docs/crawling-indexing/troubleshoot-crawling-errors
- Google migration guidance: https://developers.google.com/search/docs/crawling-indexing/site-move-with-url-changes
- AWS redirect rules: https://docs.aws.amazon.com/amplify/latest/userguide/redirect-rewrite-examples.html
- AWS SSR routing: https://docs.aws.amazon.com/amplify/latest/userguide/ssr-supported-features.html
