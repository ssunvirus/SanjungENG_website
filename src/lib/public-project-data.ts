import type { Project } from "@/src/components/projects/data";
import type { ProjectRecord } from "./project-record";
import { applyProjectOrder } from "./project-order.ts";
import { normalizeFabricDuctText } from "./fabric-duct-label.ts";

export function publicPhotoPath(src: string) {
  return src.replace(/^\/api\/admin\/project-images\//, "/api/project-images/");
}

export function mergePublicProjects(
  existing: Project[],
  saved: ProjectRecord[],
  order: string[] = [],
): Project[] {
  const toCard = (record: ProjectRecord, base?: Project): Project => ({
    ...base,
    id: record.id,
    title: normalizeFabricDuctText(record.title),
    category: normalizeFabricDuctText(record.category) === "패브릭덕트" ? "패브릭덕트" : "냉동공조",
    tag: normalizeFabricDuctText(record.category),
    description: normalizeFabricDuctText(record.summary?.trim() || record.description),
    image: record.coverPhoto
      ? publicPhotoPath(record.coverPhoto)
      : record.photos[0]
        ? publicPhotoPath(record.photos[0].src)
        : "",
    homeImage: undefined,
    thumbnailImage:
      (record.coverPhoto ?? record.photos[0]?.src) === base?.image
        ? base?.thumbnailImage
        : undefined,
    imageTop: "0%",
    imageLeft: "0%",
    href: base?.href || `/projects/${record.id}`,
  });
  return applyProjectOrder(
    [
      ...saved
        .filter((item) => !item.deleted && !existing.some((base) => base.id === item.id))
        .sort((a, b) => a.id.localeCompare(b.id))
        .map((item) => toCard(item)),
      ...existing
        .filter((base) => !saved.some((item) => item.id === base.id && item.deleted))
        .map((base) => {
          const record = saved.find((item) => item.id === base.id);
          return record ? toCard(record, base) : base;
        }),
    ],
    order,
  );
}

export function hasPublishedPhoto(records: ProjectRecord[], key: string) {
  return records.some(
    (record) =>
      !record.deleted &&
      record.photos.some((photo) => photo.src === `/api/admin/project-images/${key}`),
  );
}
