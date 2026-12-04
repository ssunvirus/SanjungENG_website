"use client";

import NextImage, { type ImageProps, type ImageLoaderProps } from "next/image";
import { useState } from "react";
import siteVariants from "@/config/site-image-variants.json";
import { imageVariantWidth } from "@/src/lib/image-variant-policy";

type SiteVariant = { width: number; src: string };
const sites = siteVariants as Record<string, SiteVariant[]>;

// Keep every existing layout/crop prop; only change the delivered image resource.
export default function ProjectImage(props: ImageProps) {
  const { src, onError, ...rest } = props;
  const [failedSource, setFailedSource] = useState<string>();
  const path = typeof src === "string" ? src : "";
  const project = /^\/api\/(?:admin\/)?project-images\/[0-9a-f-]+\.(jpg|png|webp)$/.test(path);
  const site = sites[path];
  const fallback = failedSource === path;
  const managed = project || path.startsWith("/api/site-images/");
  const ready = project || !!site?.length;
  function loader({ width }: ImageLoaderProps) {
    if (site?.length) {
      return (site.find((variant) => variant.width >= width) ?? site.at(-1)!).src;
    }
    return `${path}?w=${imageVariantWidth(width)}`;
  }
  return (
    <NextImage
      {...rest}
      src={src}
      loader={managed && ready && !fallback ? loader : props.loader}
      unoptimized={managed ? !ready || fallback : props.unoptimized}
      onError={(event) => {
        if (managed) setFailedSource(path);
        onError?.(event);
      }}
    />
  );
}
