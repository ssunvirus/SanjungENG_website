import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { S3Client, GetObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import { DynamoDBClient, paginateScan } from "@aws-sdk/client-dynamodb";
import { createImageVariants, imageHash } from "../src/lib/create-image-variants.ts";
import { imageVariantPrefix, validImageVariantManifest } from "../src/lib/image-variant-policy.ts";

try {
  process.loadEnvFile(".env.local");
} catch (error) {
  if (error.code !== "ENOENT") throw error;
}
const apply = process.argv.includes("--apply");
const folder = resolve(".local/image-variants-2026-12-04");
const Bucket = process.env.PROJECTS_IMAGES_BUCKET;
const region = process.env.PROJECTS_AWS_REGION;
const TableName = process.env.PROJECTS_TABLE_NAME;
if (!Bucket || !region || !TableName) throw new Error("Missing PROJECTS_* configuration");
const s3 = new S3Client({ region, maxAttempts: 2 });
const db = new DynamoDBClient({ region, maxAttempts: 2 });
const report = {
  apply,
  startedAt: new Date().toISOString(),
  originals: 0,
  variantBytes: 0,
  images: [],
  errors: [],
};
await mkdir(folder, { recursive: true });
async function objectBytes(Key) {
  const response = await s3.send(new GetObjectCommand({ Bucket, Key }));
  if (!response.Body) throw new Error(`Empty object: ${Key}`);
  return Buffer.from(await response.Body.transformToByteArray());
}
async function maybeManifest(scope, key) {
  try {
    const manifest = JSON.parse(
      await objectBytes(`${imageVariantPrefix(scope, key)}manifest.json`),
    );
    if (!validImageVariantManifest(manifest, scope, key)) throw new Error("InvalidManifest");
    return manifest;
  } catch (error) {
    if (["NoSuchKey", "NotFound"].includes(error.name)) return null;
    throw error;
  }
}
async function putImmutable(Key, bytes, ContentType) {
  try {
    await s3.send(
      new PutObjectCommand({
        Bucket,
        Key,
        Body: bytes,
        ContentType,
        ServerSideEncryption: "AES256",
        IfNoneMatch: "*",
        CacheControl: "private, max-age=60, must-revalidate",
      }),
    );
  } catch (error) {
    if (error.name !== "PreconditionFailed") throw error;
  }
}
try {
  const records = [];
  for await (const page of paginateScan(
    { client: db },
    {
      TableName,
      ConsistentRead: true,
      FilterExpression: "entityType = :type",
      ExpressionAttributeValues: { ":type": { S: "project" } },
    },
  )) {
    for (const item of page.Items ?? [])
      if (item.document?.S) records.push(JSON.parse(item.document.S));
  }
  await writeFile(resolve(folder, "records-before.json"), JSON.stringify(records, null, 2));
  const keys = [
    ...new Set(
      records
        .filter((record) => !record.deleted)
        .flatMap((record) =>
          record.photos.map((photo) => {
            const match = photo.src.match(
              /^\/api\/admin\/project-images\/([0-9a-f-]{36}\.(jpg|png|webp))$/,
            );
            if (!match) throw new Error(`Unexpected photo path: ${photo.src}`);
            return match[1];
          }),
        ),
    ),
  ];
  const shared = JSON.parse(await readFile("config/site-project-images.json", "utf8"));
  const tasks = [
    ...keys.map((key) => ({ scope: "project", key })),
    ...shared.map((key) => ({ scope: "site", key })),
  ];
  console.log(
    JSON.stringify({
      mode: apply ? "apply" : "dry-run",
      projects: records.filter((r) => !r.deleted).length,
      projectPhotos: keys.length,
      sitePhotos: shared.length,
    }),
  );
  const siteManifest = {};
  let index = 0;
  await Promise.all(
    Array.from({ length: 2 }, async () => {
      while (index < tasks.length) {
        const { scope, key } = tasks[index++];
        try {
          const sourceKey = scope === "site" ? `projects/shared-site/${key}` : `projects/${key}`;
          const original = await objectBytes(sourceKey);
          const sourceHash = imageHash(original);
          let manifest = scope === "project" ? await maybeManifest(scope, key) : null;
          let files;
          if (!manifest || manifest.sourceHash !== sourceHash) {
            const cache = resolve(folder, "prepared", scope, key, sourceHash);
            try {
              const cached = JSON.parse(await readFile(resolve(cache, "manifest.json"), "utf8"));
              if (
                !validImageVariantManifest(cached, scope, key) ||
                cached.sourceHash !== sourceHash
              )
                throw new Error("InvalidLocalManifest");
              files = [];
              for (const item of cached.variants) {
                const bytes = await readFile(resolve(cache, `${item.hash}.webp`));
                if (imageHash(bytes) !== item.hash) throw new Error("InvalidLocalVariant");
                files.push({ key: item.key, bytes });
              }
              manifest = cached;
            } catch (error) {
              if (error.code !== "ENOENT") throw error;
              ({ manifest, files } = await createImageVariants(original, scope, key));
              await mkdir(cache, { recursive: true });
              for (const file of files) {
                const item = manifest.variants.find((variant) => variant.key === file.key);
                await writeFile(resolve(cache, `${item.hash}.webp`), file.bytes);
              }
              await writeFile(resolve(cache, "manifest.json"), JSON.stringify(manifest));
            }
          }
          if (apply && scope === "project") {
            for (const file of files ?? []) await putImmutable(file.key, file.bytes, "image/webp");
            // Verify every byte before publishing the readiness manifest.
            for (const variant of manifest.variants) {
              const downloaded = await objectBytes(variant.key);
              if (downloaded.byteLength !== variant.bytes || imageHash(downloaded) !== variant.hash)
                throw new Error("VariantVerificationFailed");
            }
            await s3.send(
              new PutObjectCommand({
                Bucket,
                Key: `${imageVariantPrefix(scope, key)}manifest.json`,
                Body: JSON.stringify(manifest),
                ContentType: "application/json",
                ServerSideEncryption: "AES256",
                CacheControl: "no-store",
              }),
            );
          }
          if (apply && scope === "site") {
            const target = "public/images/site-generated";
            await mkdir(target, { recursive: true });
            siteManifest[`/api/site-images/${key}`] = [];
            for (const variant of manifest.variants) {
              const file = files.find((item) => item.key === variant.key);
              const name = `${variant.width}-${variant.hash}.webp`;
              await writeFile(`${target}/${name}`, file.bytes);
              if (imageHash(await readFile(`${target}/${name}`)) !== variant.hash)
                throw new Error("StaticVerificationFailed");
              siteManifest[`/api/site-images/${key}`].push({
                width: variant.width,
                src: `/images/site-generated/${name}`,
              });
            }
          }
          report.originals += original.byteLength;
          report.variantBytes += manifest.variants.reduce((sum, item) => sum + item.bytes, 0);
          report.images.push({ scope, key, originalBytes: original.byteLength, manifest });
          console.log(`${report.images.length}/${tasks.length} ${scope}/${key}`);
        } catch (error) {
          report.errors.push({ scope, key, error: error.name, message: error.message });
          console.error(`Failed: ${scope}/${key}: ${error.name}`);
        }
      }
    }),
  );
  // Do not switch the site manifest if even one source failed preparation.
  if (apply && report.errors.length === 0)
    await writeFile(
      "config/site-image-variants.json",
      JSON.stringify(siteManifest, null, 2) + "\n",
    );
} finally {
  report.finishedAt = new Date().toISOString();
  await writeFile(
    resolve(folder, apply ? "applied.json" : "dry-run.json"),
    JSON.stringify(report, null, 2) + "\n",
  );
  s3.destroy();
  db.destroy();
}
console.log(
  JSON.stringify({
    prepared: report.images.length,
    errors: report.errors.length,
    originalBytes: report.originals,
    variantBytes: report.variantBytes,
  }),
);
if (report.errors.length) process.exitCode = 1;
