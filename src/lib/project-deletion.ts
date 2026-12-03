import "server-only";
import {
  getProjectRecord,
  listProjects,
  saveProject,
  finalizeProjectDeletion,
} from "./projects-db";
import { deleteProjectImage } from "./project-images-s3";
import { projectImagePathPattern } from "./project-images";
import type { ProjectRecord } from "./project-record";

export function pendingProjectDeletion(record: ProjectRecord) {
  return record.deleted === true;
}

function conflict(): never {
  const error = new Error("ProjectChanged");
  error.name = "ConditionalCheckFailedException";
  throw error;
}

export async function permanentlyDeleteProject(input: ProjectRecord) {
  let record = await getProjectRecord(input.id);
  if (!record) return { cleanupPending: false };
  if (!record.deleted) {
    if (record.version !== input.version) conflict();
    record = await saveProject({ ...record, deleted: true });
  }
  try {
    const records = await listProjects();
    const used = new Set(
      records
        .filter((item) => !item.deleted)
        .flatMap((item) => item.photos.map((photo) => photo.src)),
    );
    const candidates = [...new Set(record.photos.map((photo) => photo.src))].filter(
      (src) => projectImagePathPattern.test(src) && !used.has(src),
    );
    for (const src of candidates) await deleteProjectImage(src.split("/").at(-1)!);
    await finalizeProjectDeletion(record);
    return { cleanupPending: false };
  } catch {
    // Keep the deletion record and photo list for an idempotent retry.
    return { cleanupPending: true };
  }
}
