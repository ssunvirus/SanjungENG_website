import { projectImagePathPattern } from "./project-images.ts";
import { applyProjectOrder } from "./project-order.ts";
import { completeLegacyProject } from "./legacy-project-photos.ts";
import { normalizeFabricDuctText } from "./fabric-duct-label.ts";
import { parseProjectVideo, type ProjectVideoRecord } from "./project-media.ts";

export type ProjectPhoto = { src: string; alt: string; caption?: string; displayWidth?: number } & (
  { width: number; height: number } | { width?: never; height?: never }
);

export type ProjectRecord = {
  id: string;
  title: string;
  category: string;
  location: string;
  description: string;
  summary?: string;
  blogUrl?: string;
  status: "공개";
  photos: ProjectPhoto[];
  coverPhoto?: string;
  version: number;
  deleted?: true;
  photosVersion?: 1;
  video?: ProjectVideoRecord;
};

export function parseProject(value: unknown): ProjectRecord {
  if (!value || typeof value !== "object") throw new Error("InvalidProject");
  const p = value as Record<string, unknown>;
  function field(key: string, max: number, required = false) {
    const v = p[key];
    if (typeof v !== "string" || v.length > max || (required && !v.trim()))
      throw new Error("InvalidProject");
    return normalizeFabricDuctText(v.trim());
  }
  const id = field("id", 100, true);
  const video = parseProjectVideo(p.video);
  let blogUrl: string | undefined;
  if (p.blogUrl !== undefined) {
    if (typeof p.blogUrl !== "string" || p.blogUrl.length > 2000) throw new Error("InvalidProject");
    blogUrl = p.blogUrl.trim();
    if (blogUrl) {
      let url: URL;
      try {
        url = new URL(blogUrl);
      } catch {
        throw new Error("InvalidProject");
      }
      if (
        url.protocol !== "https:" ||
        !["blog.naver.com", "m.blog.naver.com"].includes(url.hostname) ||
        url.username ||
        url.password ||
        url.port
      )
        throw new Error("InvalidProject");
    }
  }
  if (!/^[a-z0-9][a-z0-9-]*$/.test(id) || id === "project-order") throw new Error("InvalidProject");
  const category = field("category", 30, true);
  if (!["냉동기", "항온항습기", "냉각탑", "저온저장고", "패브릭덕트", "기타"].includes(category))
    throw new Error("InvalidProject");
  if (!Number.isSafeInteger(p.version) || (p.version as number) < 0)
    throw new Error("InvalidProject");
  if (!Array.isArray(p.photos) || p.photos.length > 30) throw new Error("InvalidProject");
  if (p.photosVersion !== undefined && p.photosVersion !== 1) throw new Error("InvalidProject");
  const photos = p.photos.map((photo: unknown) => {
    if (!photo || typeof photo !== "object") throw new Error("InvalidProject");
    const {
      src,
      alt,
      width,
      height,
      displayWidth,
      caption: visibleCaption,
    } = photo as Record<string, unknown>;
    if (
      typeof src !== "string" ||
      (!/^\/images\/[a-zA-Z0-9_./%-]+$/.test(src) && !projectImagePathPattern.test(src)) ||
      src.includes("..") ||
      /%2e|%2f|%5c/i.test(src) ||
      src.length > 500 ||
      typeof alt !== "string" ||
      alt.length > 300
    )
      throw new Error("InvalidProject");
    let caption = normalizeFabricDuctText(alt.trim());
    // Repair known typos in older admin records when reading and saving them.
    if (id === "anseong-cold-storage-defrost-maintenance") {
      caption = caption
        .replaceAll("팬 교체 빛 배선 정비", "팬 교체 및 배선 정비")
        .replaceAll("안성시 냉동창고 냉동창고", "안성시 냉동창고");
    }
    if (id === "yongin-building-absorption-chiller-cleaning") {
      caption = caption.replaceAll("전열관 세관 작업 완룐", "전열관 세관 작업 완료");
    }
    const positiveSize = (value: unknown) =>
      Number.isSafeInteger(value) && (value as number) > 0 && (value as number) <= 50000;
    if (
      (width !== undefined || height !== undefined) &&
      (!positiveSize(width) || !positiveSize(height))
    )
      throw new Error("InvalidProject");
    if (displayWidth !== undefined && !positiveSize(displayWidth))
      throw new Error("InvalidProject");
    if (
      visibleCaption !== undefined &&
      (typeof visibleCaption !== "string" || visibleCaption.length > 300)
    )
      throw new Error("InvalidProject");
    return {
      src,
      alt: caption,
      ...(typeof visibleCaption === "string"
        ? { caption: normalizeFabricDuctText(visibleCaption) }
        : {}),
      ...(typeof displayWidth === "number" ? { displayWidth } : {}),
      ...(typeof width === "number" && typeof height === "number" ? { width, height } : {}),
    } as ProjectPhoto;
  });
  if (
    p.coverPhoto !== undefined &&
    (typeof p.coverPhoto !== "string" || !photos.some((photo) => photo.src === p.coverPhoto))
  )
    throw new Error("InvalidProject");
  return {
    id,
    title: field("title", 150, true),
    category,
    location: field("location", 100),
    description: field("description", 5000),
    summary: p.summary === undefined ? "" : field("summary", 50).replace(/\s+/g, " "),
    ...(blogUrl !== undefined ? { blogUrl } : {}),
    status: "공개",
    photos,
    ...(video ? { video } : {}),
    ...(typeof p.coverPhoto === "string" ? { coverPhoto: p.coverPhoto } : {}),
    version: p.version as number,
    ...(p.deleted === true ? { deleted: true as const } : {}),
    ...(p.photosVersion === 1 ? { photosVersion: 1 as const } : {}),
  };
}

export function mergeAdminProjects(
  existing: ProjectRecord[],
  saved: ProjectRecord[],
  order: string[] = [],
) {
  const merged = [
    ...saved
      .filter((item) => !item.deleted && !existing.some((base) => base.id === item.id))
      .sort((a, b) => a.id.localeCompare(b.id)),
    ...existing
      .filter((base) => !saved.some((item) => item.id === base.id && item.deleted))
      .map((base) =>
        completeLegacyProject(
          (() => {
            const record = saved.find((item) => item.id === base.id);
            return record ? { ...record, blogUrl: record.blogUrl ?? base.blogUrl } : base;
          })(),
          base.photos?.[0]?.src,
        ),
      ),
  ];
  return applyProjectOrder(merged, order);
}
