export const IMAGE_VARIANT_VERSION = "webp-q90-v1";
export const IMAGE_VARIANT_WIDTHS = [640, 960, 1600, 2560] as const;
export type ImageVariantWidth = (typeof IMAGE_VARIANT_WIDTHS)[number];
export type ImageVariantScope = "project" | "site";
export type ImageVariantManifest = {
  version: string;
  sourceHash: string;
  variants: { width: number; height: number; bytes: number; hash: string; key: string }[];
};

export function imageVariantWidth(width: number): ImageVariantWidth {
  return (
    IMAGE_VARIANT_WIDTHS.find((candidate) => candidate >= width) ?? IMAGE_VARIANT_WIDTHS.at(-1)!
  );
}

export function imageVariantPrefix(scope: ImageVariantScope, key: string) {
  if (!/^[0-9a-f-]{36}\.(jpg|png|webp)$/.test(key)) throw new Error("InvalidImageKey");
  return `projects/variants/${IMAGE_VARIANT_VERSION}/${scope}/${key}/`;
}

export function validImageVariantManifest(
  value: unknown,
  scope: ImageVariantScope,
  key: string,
): value is ImageVariantManifest {
  if (!value || typeof value !== "object") return false;
  const manifest = value as ImageVariantManifest;
  const prefix = imageVariantPrefix(scope, key);
  return (
    manifest.version === IMAGE_VARIANT_VERSION &&
    /^[0-9a-f]{64}$/.test(manifest.sourceHash) &&
    Array.isArray(manifest.variants) &&
    manifest.variants.length > 0 &&
    manifest.variants.length <= IMAGE_VARIANT_WIDTHS.length &&
    manifest.variants.every(
      (v) =>
        Number.isInteger(v.width) &&
        v.width > 0 &&
        v.width <= 2560 &&
        Number.isInteger(v.height) &&
        v.height > 0 &&
        v.bytes > 0 &&
        v.bytes <= 4 * 1024 * 1024 &&
        /^[0-9a-f]{64}$/.test(v.hash) &&
        v.key === `${prefix}${v.width}-${v.hash}.webp`,
    )
  );
}
