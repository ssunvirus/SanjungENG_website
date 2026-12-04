# Mobile image delivery audit — 2026-12-04

Audited 10 public routes on the local development server at 390px using headless Chromium, reduced motion, and a full-page scroll: home, about, solutions, cold-storage, cooling-tower, precision-ac, fabric-duct, fabric-duct/resources, projects, and contact. Analytics requests were stubbed. No production changes were made.

CSS-hidden desktop photos were still requested on mobile in the home project carousel, chiller cleaning step/comparison photos, and fabric-duct installation steps. Added `DesktopPicture`, which selects an inline pixel below 1024px and preserves the original desktop image/loader at larger widths. Applied only to photo containers already hidden below that breakpoint. Existing mobile photo components and original assets remain intact.

After the change, the affected hidden desktop photo requests were absent in the mobile audit. Customer marquee copies share image URLs; their presence in the DOM is not evidence of duplicate network transfers. No byte savings or production Core Web Vitals improvement is inferred from this development-server audit.

Validation: all 10 audited routes had no page errors; targeted ESLint and TypeScript checks passed. Chiller image geometry (position, dimensions, object-fit) matched before/after at 390px and 1440px, with no parent-position warnings. At 1440px, all 16 home carousel photo elements and all 3 fabric-duct step photos loaded actual images, not the inline mobile source.

Local audit scripts and JSON/screenshots are under git-ignored `.local/image-parent-fix/`. No commit, push, or deployment was performed.
