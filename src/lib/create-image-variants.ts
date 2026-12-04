import sharp from "sharp";
import { createHash } from "node:crypto";
import {
  IMAGE_VARIANT_VERSION,
  IMAGE_VARIANT_WIDTHS,
  imageVariantPrefix,
} from "./image-variant-policy.ts";
import type { ImageVariantManifest, ImageVariantScope } from "./image-variant-policy.ts";

export const imageHash = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex");

// Always encode directly from the untouched original, never from another variant.
export async function createImageVariants(
  original: Uint8Array,
  scope: ImageVariantScope,
  key: string,
) {
  const prefix = imageVariantPrefix(scope, key);
  const metadata = await sharp(original, { limitInputPixels: 80_000_000 }).metadata();
  if ((metadata.pages ?? 1) > 1) throw new Error("AnimatedImageNotSupported");
  const manifest: ImageVariantManifest = {
    version: IMAGE_VARIANT_VERSION,
    sourceHash: imageHash(original),
    variants: [],
  };
  const files: { key: string; bytes: Buffer }[] = [];
  for (const width of IMAGE_VARIANT_WIDTHS) {
    const { data, info } = await sharp(original, { limitInputPixels: 80_000_000 })
      .rotate()
      .resize({ width, withoutEnlargement: true })
      .webp({ quality: 90, effort: 4 })
      .toBuffer({ resolveWithObject: true });
    if (manifest.variants.some((item) => item.width === info.width)) continue;
    if (data.byteLength > 4 * 1024 * 1024) throw new Error("ImageVariantTooLarge");
    const hash = imageHash(data);
    const objectKey = `${prefix}${info.width}-${hash}.webp`;
    manifest.variants.push({
      key: objectKey,
      width: info.width,
      height: info.height,
      bytes: data.byteLength,
      hash,
    });
    files.push({ key: objectKey, bytes: data });
  }
  return { manifest, files };
}
