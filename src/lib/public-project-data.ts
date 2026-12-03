import type { Project } from "./project-card";
import type { ProjectRecord } from "./project-record";
import { applyProjectOrder } from "./project-order.ts";
import { normalizeFabricDuctText } from "./fabric-duct-label.ts";
import { projectPath } from "./project-routing.ts";

export function publicPhotoPath(src: string) {
  return src.replace(/^\/api\/admin\/project-images\//, "/api/project-images/");
}

export function publicCards(records: ProjectRecord[], order: string[] = []): Project[] {
  return applyProjectOrder(
    records
      .filter((record) => !record.deleted)
      .sort((a, b) => a.id.localeCompare(b.id))
      .map((record) => ({
        id: record.id,
        title: normalizeFabricDuctText(record.title),
        category:
          normalizeFabricDuctText(record.category) === "패브릭덕트"
            ? ("패브릭덕트" as const)
            : ("냉동공조" as const),
        tag: normalizeFabricDuctText(record.category),
        description: normalizeFabricDuctText(record.summary?.trim() || record.description),
        image: publicPhotoPath(record.coverPhoto ?? record.photos[0]?.src ?? ""),
        imageTop: "0%",
        imageFit: record.cardImageFit,
        imageLeft: "0%",
        href: projectPath(record.id),
      })),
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
