import "server-only";
import {
  S3Client,
  GetObjectCommand,
  PutObjectCommand,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { createImageVariants } from "./create-image-variants";
import { imageVariantPrefix, validImageVariantManifest } from "./image-variant-policy";
import type { ImageVariantScope, ImageVariantManifest } from "./image-variant-policy";

const clients = new Map<string, S3Client>();
function storage() {
  const Bucket = process.env.PROJECTS_IMAGES_BUCKET;
  const region = process.env.PROJECTS_AWS_REGION;
  if (!Bucket || !region) throw new Error("ImagesUnconfigured");
  let client = clients.get(region);
  if (!client) {
    client = new S3Client({
      region,
      maxAttempts: 2,
      requestHandler: { connectionTimeout: 3000, requestTimeout: 15000 },
    });
    clients.set(region, client);
  }
  return { Bucket, client };
}

async function readManifest(scope: ImageVariantScope, key: string) {
  const { Bucket, client } = storage();
  try {
    const response = await client.send(
      new GetObjectCommand({ Bucket, Key: `${imageVariantPrefix(scope, key)}manifest.json` }),
    );
    if (!response.Body) throw new Error("InvalidVariantManifest");
    const bytes = await response.Body.transformToByteArray();
    if (bytes.byteLength > 16384) throw new Error("InvalidVariantManifest");
    const manifest: unknown = JSON.parse(Buffer.from(bytes).toString("utf8"));
    if (!validImageVariantManifest(manifest, scope, key)) throw new Error("InvalidVariantManifest");
    return manifest;
  } catch (error) {
    if (
      error &&
      typeof error === "object" &&
      "name" in error &&
      ["NoSuchKey", "NotFound"].includes(String(error.name))
    )
      return null;
    throw error;
  }
}

export async function prepareProjectImageVariants(original: Uint8Array, key: string) {
  const { Bucket, client } = storage();
  // New uploads use fresh UUIDs. Do not require ListBucket on a missing manifest.
  const { manifest, files } = await createImageVariants(original, "project", key);
  for (const file of files) {
    try {
      await client.send(
        new PutObjectCommand({
          Bucket,
          Key: file.key,
          Body: file.bytes,
          ContentType: "image/webp",
          ServerSideEncryption: "AES256",
          IfNoneMatch: "*",
          CacheControl: "private, max-age=60, must-revalidate",
        }),
      );
    } catch (error) {
      if (
        !error ||
        typeof error !== "object" ||
        !("name" in error) ||
        error.name !== "PreconditionFailed"
      )
        throw error;
    }
  }
  // Commit the manifest last. A partially prepared image keeps its original path.
  await client.send(
    new PutObjectCommand({
      Bucket,
      Key: `${imageVariantPrefix("project", key)}manifest.json`,
      Body: JSON.stringify(manifest),
      ContentType: "application/json",
      ServerSideEncryption: "AES256",
      CacheControl: "no-store",
    }),
  );
}

export async function projectImageVariantUrl(
  key: string,
  width: number,
  cacheControl = "private, max-age=60, must-revalidate",
) {
  const manifest = await readManifest("project", key);
  if (!manifest) return null;
  const variant =
    manifest.variants.find((item) => item.width >= width) ?? manifest.variants.at(-1)!;
  const { Bucket, client } = storage();
  return getSignedUrl(
    client,
    new GetObjectCommand({
      Bucket,
      Key: variant.key,
      ResponseContentType: "image/webp",
      ResponseContentDisposition: "inline",
      ResponseCacheControl: cacheControl,
    }),
    { expiresIn: 60 },
  );
}

export async function deleteProjectImageVariants(key: string) {
  const manifest: ImageVariantManifest | null = await readManifest("project", key);
  if (!manifest) return;
  const { Bucket, client } = storage();
  // Keep the manifest until every object is removed so a failed cleanup can retry.
  for (const variant of manifest.variants)
    await client.send(new DeleteObjectCommand({ Bucket, Key: variant.key }));
  await client.send(
    new DeleteObjectCommand({ Bucket, Key: `${imageVariantPrefix("project", key)}manifest.json` }),
  );
}
