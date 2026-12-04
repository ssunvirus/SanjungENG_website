# Image delivery

Original photos and database paths remain unchanged. Display images are encoded directly from originals with Sharp, WebP Q90, auto-orientation, no enlargement, and widths up to 640/960/1600/2560. A small original produces fewer sizes. Animation, excessive pixel counts, and display images over 4 MiB are rejected during preparation; the original remains available.

## Two delivery paths

- Shared service photos: `config/site-image-variants.json` maps the twelve allowed `/api/site-images/` originals to verified, hash-named files in `public/images/site-generated/`. These ship with the website and use its existing CDN. Old API URLs remain valid for fallback and external references.
- Published project photos: the existing public API checks current published references, accepts only the four supported `w` sizes, and redirects to a 60-second signed private S3 variant. No large image body passes through the website server. This path intentionally avoids a permanent public CDN copy of a removable project photo. It retains the existing 60-second public-record/browser caching limits.

`ProjectImage.tsx` keeps existing layout, crop and size props and generates responsive sources with a custom loader. It does not pass API images through Amplify's optimizer. Missing readiness metadata falls back to the original; failed display resources also fall back to the original on the client. Ordinary static images retain Next image optimization.

Admin editor/list/cleanup thumbnails use the same prepared sizes through the authenticated admin API. Authentication runs before any variant lookup or signing, and both the redirect and signed response retain `private, no-store`. Large originals also use a short-lived signed response to avoid the hosting payload limit.

## Preparation and migration

From `web`, with valid AWS credentials and `PROJECTS_*` configuration:

```powershell
$env:AWS_PROFILE = 'sanjung-website'
npm run images:prepare
npm run images:prepare -- --apply
```

Dry-run reads published records and original S3 bytes, validates/encodes files locally, and saves hashes, source sizes, and a DB snapshot under `.local/image-variants-2026-12-04/`. It does not write AWS or switch the site manifest. The local prepared-file cache makes retries resumable.

Apply writes only `projects/variants/webp-q90-v1/project/{original-key}/` in S3. Original keys and DB records are never overwritten or deleted. Immutable WebP objects use conditional writes. Every uploaded variant is downloaded and SHA-256 checked before the readiness manifest is published. Shared files are verified locally; their public mapping switches only when the full batch succeeds. These local files must be included in the next website deployment.

New admin uploads preserve the original first, then prepare private display sizes. If preparation fails, upload still succeeds with the original, logs a pending-preparation error, and a later batch can retry after the photo is saved to a public project. Existing explicit photo-deletion workflows also clean ready derivative objects; the migration itself never invokes deletion.

## Validation and rollback

Run tests, lint, type checking, build, and the image audit against a local production build before deployment. After deployment, run `npm run images:audit:live` against the public site. Also exercise carousel/tab states and visually inspect representative mobile/desktop photos. Network success alone is not aesthetic acceptance.

To roll back delivery, restore the previous component imports/API behavior or an earlier deployment. The original paths and bytes are still available. Do not delete originals or the prepared assets as part of rollback; keep files referenced by older deployments. A failed new deployment does not require rolling back S3 readiness manifests because older code ignores them.

No new CDN distribution, public bucket permissions, IAM changes, or permanent public project-image URLs are introduced.

## Verification on 2026-12-04

- Prepared 215 published project photos (744 private S3 WebP variants) and 12 shared service photos (43 static WebP variants). Batch errors: zero. Originals and DB records were not written or deleted.
- All S3 variant bodies were downloaded and SHA-256 checked before publishing their manifests.
- 176 unit tests, ESLint, TypeScript and production build passed.
- A local production server using the real AWS image storage passed the 34-page audit: 2,340 image URLs, zero image/page failures.
- Chromium at 1280px and 390px with DPR2 passed 24 page/tab states with zero broken images. Blocking generated service-image files confirmed automatic original fallback. Analytics/third-party requests were blocked during this browser check; no forms were submitted.
- This verifies the local production build. Public deployment and its post-deployment audit remain separate.
